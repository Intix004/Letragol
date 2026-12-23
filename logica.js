// Lógica pura de "Letragol" (sin DOM), testeable con bun/node.
import { PALABRAS_CRUDAS } from "./palabras.js";

export const LETRAS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZÑ"];

export const MAX_FALLOS = 7;
export const TIEMPO_RONDA = 60; // segundos
export const GOLES_PARA_GANAR = 3;
export const RONDAS_TRABADAS_PARA_EMPATE = 5;
export const PALABRAS_POR_TANDA = 10;

// Dificultad del bot: qué tan seguido apunta a una letra correcta y cuánto tarda.
// Cada nivel hereda la exigencia que tenía el siguiente y "Abuelo viudo" sube
// todavía más: el bot apunta a una letra de la palabra 85% de las veces y juega
// entre 1,2 y 2 segundos por intento.
export const DIFICULTADES = {
  facil: {
    id: "facil",
    nombre: "Usuario de twitter",
    etiqueta: "Fácil",
    probAcierto: 0.5,
    esperaMin: 3000,
    esperaMax: 4800,
    descripcion: "El bot se distrae scrolleando: piensa lento y se equivoca bastante.",
  },
  normal: {
    id: "normal",
    nombre: "Streamer de Fútbol",
    etiqueta: "Normal",
    probAcierto: 0.7,
    esperaMin: 1800,
    esperaMax: 3000,
    descripcion: "El bot reacciona al chat y juega a ritmo normal.",
  },
  dificil: {
    id: "dificil",
    nombre: "Abuelo viudo",
    etiqueta: "Difícil",
    probAcierto: 0.85,
    esperaMin: 1200,
    esperaMax: 2000,
    descripcion: "El bot mira fútbol desde 1960: adivina rapidísimo y casi no falla.",
  },
};

export const PROB_BOT_ACIERTO = 0.5; // valor por defecto de botEligeLetra

/** Pasa a mayúsculas, saca tildes (pero conserva la Ñ) y deja solo letras. */
export function normalizar(texto) {
  return String(texto)
    .toUpperCase()
    .replace(/Ñ/g, "\u0001")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\u0001/g, "Ñ")
    .replace(/[^A-ZÑ]/g, "");
}

export const PALABRAS = [...new Set(PALABRAS_CRUDAS.map(normalizar))];

export const ZONAS = [
  { id: "IA", nombre: "Izquierda arriba", corto: "Izq. arriba" },
  { id: "CA", nombre: "Centro arriba", corto: "Centro arriba" },
  { id: "DA", nombre: "Derecha arriba", corto: "Der. arriba" },
  { id: "IB", nombre: "Izquierda abajo", corto: "Izq. abajo" },
  { id: "CB", nombre: "Centro abajo", corto: "Centro abajo" },
  { id: "DB", nombre: "Derecha abajo", corto: "Der. abajo" },
];

/** Muestra la primera letra y el resto como guiones bajos; revela las acertadas. */
export function patron(palabra, letras) {
  return [...palabra]
    .map((c, i) => (i === 0 || letras.has(c) ? c : "_"))
    .join("");
}

/** ¿Ya están todas las letras (menos la inicial, que siempre se ve)? */
export function estaCompleta(palabra, letras) {
  return [...palabra].slice(1).every((c) => letras.has(c));
}

/** El bot elige una letra: con probabilidad `prob` apunta a una que está en la palabra. */
export function botEligeLetra(palabra, usadas, rng = Math.random, prob = PROB_BOT_ACIERTO) {
  const disponibles = LETRAS.filter((l) => !usadas.has(l));
  if (disponibles.length === 0) return null;
  const pendientes = [...new Set([...palabra.slice(1)].filter((l) => !usadas.has(l)))];
  if (pendientes.length > 0 && rng() < prob) {
    return pendientes[Math.floor(rng() * pendientes.length)];
  }
  return disponibles[Math.floor(rng() * disponibles.length)];
}

export function elegirPalabraBot(lista = PALABRAS, excluir = "", rng = Math.random) {
  const opciones = lista.filter((p) => p !== excluir);
  return opciones[Math.floor(rng() * opciones.length)];
}

/** Tanda de N palabras distintas elegidas al azar (para mostrar al jugador). */
export function elegirMuestraPalabras(lista = PALABRAS, cantidad = PALABRAS_POR_TANDA, rng = Math.random) {
  const copia = [...new Set(lista)];
  const n = Math.min(cantidad, copia.length);
  for (let i = 0; i < n; i++) {
    const j = i + Math.floor(rng() * (copia.length - i));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia.slice(0, n);
}

export function zonaAlAzar(rng = Math.random) {
  return ZONAS[Math.floor(rng() * ZONAS.length)].id;
}

// Eventos inesperados que pueden pasar en cada penal (se sortea uno por tiro).
// - ligamentos: el pateador se rompe los ligamentos y pierde la partida.
// - muerte: el pateador se lesiona grave y muere; pierde la partida.
// - resbalon: el pateador se resbala, se cae y erra el tiro (no es gol).
// - distraido: el arquero se distrae, no se mueve y es gol.
// - policia: dos policías se llevan preso al pateador; gana el otro equipo.
// - alien: una nave se lleva al pateador o al arquero; gana quien queda.
export const EVENTOS_PENAL = {
  ligamentos: { prob: 0.02, fatal: true },
  muerte: { prob: 0.005, fatal: true },
  resbalon: { prob: 0.05, fatal: false },
  distraido: { prob: 0.005, fatal: false },
  policia: { prob: 0.005, fatal: true },
  alien: { prob: 0.002, fatal: true },
};

const BASE_SORTEO_EVENTO = 10000;

/**
 * Sortea el evento del penal (o null si el tiro sigue normal).
 * Se usa una base entera de 10000 para que los bordes de cada probabilidad
 * queden exactos y no los corra la coma flotante.
 */
export function sortearEventoPenal(rng = Math.random) {
  // El epsilon evita que un borde exacto (por ejemplo 0.087 * 10000 =
  // 869.9999999999999) caiga en la franja anterior por la coma flotante.
  const r = Math.floor(rng() * BASE_SORTEO_EVENTO + 1e-9);
  let acumulado = 0;
  for (const [tipo, datos] of Object.entries(EVENTOS_PENAL)) {
    acumulado += Math.round(datos.prob * BASE_SORTEO_EVENTO);
    if (r < acumulado) return tipo;
  }
  return null;
}

/** Elige a quién se lleva la nave alienígena: 50% pateador, 50% arquero. */
export function elegirVictimaAlien(rng = Math.random) {
  return rng() < 0.5 ? "pateador" : "arquero";
}

/**
 * Quién gana la partida cuando el evento es fatal.
 * - ligamentos, muerte y policía: el pateador queda afuera, gana su rival.
 * - alien: la nave se lleva al pateador o al arquero; gana quien queda en la cancha.
 */
export function ganadorPorEventoFatal(tipoEvento, victimaAlien, pateador) {
  const jugadorPatea = pateador === "jugador";
  if (tipoEvento === "alien") {
    const seLlevanPateador = victimaAlien !== "arquero";
    return (seLlevanPateador ? !jugadorPatea : jugadorPatea) ? "jugador" : "bot";
  }
  return jugadorPatea ? "bot" : "jugador";
}

export function nombreZona(id) {
  const z = ZONAS.find((x) => x.id === id);
  return z ? z.nombre : id;
}

/**
 * Resuelve un penal.
 * - Laterales: solo ataja si el arquero eligió exactamente la misma zona.
 * - Centro: si el pateador tira al centro y el arquero también elige centro
 *   (arriba o abajo da igual), hay 50% de atajada.
 */
export function resultadoPenal(zonaPateador, zonaArquero, rng = Math.random) {
  const esCentro = (z) => z[0] === "C";
  if (esCentro(zonaPateador)) {
    if (esCentro(zonaArquero)) return rng() < 0.5 ? "atajada" : "gol";
    return "gol";
  }
  return zonaPateador === zonaArquero ? "atajada" : "gol";
}
