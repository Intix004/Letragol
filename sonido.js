// Efectos de sonido de Letragol, sintetizados con la Web Audio API.
// No usa archivos externos ni librerías. El AudioContext se crea y desbloquea
// con el primer gesto del usuario (política de autoplay de Chrome).
// El estado del botón de sonido se guarda en localStorage.

const CLAVE_SONIDO = "letragol.sonido";
const VOLUMEN_MAESTRO = 0.6;

let ctx = null;
let maestro = null;
let bufferRuido = null;
let silenciado = false;
let botonSonido = null;
let instalado = false;

function leerPreferencia() {
  try {
    return localStorage.getItem(CLAVE_SONIDO) === "off";
  } catch {
    return false;
  }
}

function guardarPreferencia() {
  try {
    localStorage.setItem(CLAVE_SONIDO, silenciado ? "off" : "on");
  } catch {
    // Sin almacenamiento: el botón funciona igual durante esta sesión.
  }
}

silenciado = leerPreferencia();

/* ===================== Botón y desbloqueo ===================== */

function actualizarBoton() {
  if (!botonSonido) return;
  botonSonido.textContent = silenciado ? "🔇" : "🔊";
  botonSonido.classList.toggle("silenciado", silenciado);
  botonSonido.setAttribute(
    "aria-label",
    silenciado ? "Activar sonido" : "Silenciar sonido"
  );
  botonSonido.title = silenciado ? "Activar sonido" : "Silenciar sonido";
}

function crearContexto() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try {
    ctx = new AC();
    maestro = ctx.createGain();
    maestro.gain.value = VOLUMEN_MAESTRO;
    maestro.connect(ctx.destination);
  } catch {
    ctx = null;
    maestro = null;
  }
  return ctx;
}

function desbloquear() {
  const c = crearContexto();
  if (!c) return;
  if (c.state === "suspended") c.resume().catch(() => {});
}

function asegurarContexto() {
  if (silenciado) return null;
  const c = crearContexto();
  if (!c) return null;
  if (c.state === "suspended") c.resume().catch(() => {});
  return c;
}

/**
 * Prepara el botón de sonido y desbloquea el audio con el primer gesto.
 * Se llama una sola vez al cargar la página.
 */
export function iniciarSonido(boton = null) {
  botonSonido = boton;
  actualizarBoton();
  if (instalado || typeof window === "undefined") return;
  instalado = true;

  const desbloquearGesto = () => desbloquear();
  window.addEventListener("pointerdown", desbloquearGesto, { capture: true, passive: true });
  window.addEventListener("touchstart", desbloquearGesto, { capture: true, passive: true });
  window.addEventListener("keydown", desbloquearGesto, { passive: true });

  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && !silenciado && ctx && ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
    });
  }

  if (boton) {
    boton.addEventListener("click", () => {
      silenciado = !silenciado;
      guardarPreferencia();
      actualizarBoton();
      // Si había un sonido sonando, se corta en el acto al silenciar.
      if (maestro) maestro.gain.value = silenciado ? 0 : VOLUMEN_MAESTRO;
      if (!silenciado) {
        desbloquear();
        sonarAcierto(0.7);
      }
    });
  }
}

/* ===================== Piezas de síntesis ===================== */

function obtenerBufferRuido(c) {
  if (bufferRuido && bufferRuido.sampleRate === c.sampleRate) return bufferRuido;
  const duracion = 2; // segundos
  const cantidad = Math.floor(c.sampleRate * duracion);
  const buffer = c.createBuffer(1, cantidad, c.sampleRate);
  const datos = buffer.getChannelData(0);
  for (let i = 0; i < cantidad; i++) datos[i] = Math.random() * 2 - 1;
  bufferRuido = buffer;
  return buffer;
}

/** Tono simple con envolvente suave (sirve para notas, golpes y glissandos). */
function tono({
  inicio = 0,
  freq = 440,
  freqFinal = null,
  dur = 0.2,
  tipo = "sine",
  volumen = 0.12,
  ataque = 0.012,
}) {
  const c = asegurarContexto();
  if (!c) return;
  const t0 = c.currentTime + Math.max(0, inicio);
  const osc = c.createOscillator();
  const g = c.createGain();

  osc.type = tipo;
  osc.frequency.setValueAtTime(Math.max(20, freq), t0);
  if (freqFinal && freqFinal !== freq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqFinal), t0 + dur);
  }

  const at = Math.max(0.002, Math.min(ataque, dur * 0.5));
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, volumen), t0 + at);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  osc.connect(g);
  g.connect(maestro);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
  osc.onended = () => {
    try {
      osc.disconnect();
      g.disconnect();
    } catch {
      // El nodo ya se desconectó.
    }
  };
}

/** Ráfaga de ruido filtrado: sirve para patadas, red, tribuna y viento. */
function ruido({
  inicio = 0,
  dur = 0.2,
  volumen = 0.12,
  tipo = "lowpass",
  freq = 1200,
  freqFinal = null,
  q = 0.8,
  ataque = 0.01,
}) {
  const c = asegurarContexto();
  if (!c) return;
  const t0 = c.currentTime + Math.max(0, inicio);

  const src = c.createBufferSource();
  src.buffer = obtenerBufferRuido(c);
  src.loop = true;

  const filtro = c.createBiquadFilter();
  filtro.type = tipo;
  filtro.Q.value = q;
  filtro.frequency.setValueAtTime(Math.max(20, freq), t0);
  if (freqFinal && freqFinal !== freq) {
    filtro.frequency.exponentialRampToValueAtTime(Math.max(20, freqFinal), t0 + dur);
  }

  const g = c.createGain();
  const at = Math.max(0.003, Math.min(ataque, dur * 0.8));
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, volumen), t0 + at);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  src.connect(filtro);
  filtro.connect(g);
  g.connect(maestro);
  src.start(t0, Math.random() * 0.4);
  src.stop(t0 + dur + 0.03);
  src.onended = () => {
    try {
      src.disconnect();
      filtro.disconnect();
      g.disconnect();
    } catch {
      // Los nodos ya se desconectaron.
    }
  };
}

/* ===================== Efectos del juego ===================== */

/** Silbato del árbitro: doble pitido en el penal, uno corto al empezar la ronda. */
function soploSilbato(inicio, dur) {
  const c = asegurarContexto();
  if (!c) return;
  const t0 = c.currentTime + inicio;

  const g = c.createGain();
  const at = 0.015;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.15, t0 + at);
  g.gain.setValueAtTime(0.15, t0 + Math.max(at + 0.01, dur - 0.06));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  g.connect(maestro);

  // Varias ondas muy juntas dan el "gorgoteo" del silbato de árbitro.
  const capas = [
    [2620, "triangle", 0.7],
    [2740, "sine", 0.35],
    [3380, "sine", 0.12],
  ];
  let vivas = capas.length;
  for (const [f, tipo, v] of capas) {
    const osc = c.createOscillator();
    const og = c.createGain();
    osc.type = tipo;
    og.gain.value = v;
    osc.frequency.setValueAtTime(f * 0.88, t0);
    osc.frequency.exponentialRampToValueAtTime(f, t0 + 0.035);
    osc.frequency.setValueAtTime(f, t0 + Math.max(0.05, dur - 0.06));
    osc.frequency.exponentialRampToValueAtTime(f * 0.93, t0 + dur);
    osc.connect(og);
    og.connect(g);
    osc.start(t0);
    osc.stop(t0 + dur + 0.04);
    osc.onended = () => {
      try {
        osc.disconnect();
        og.disconnect();
        vivas--;
        if (vivas === 0) g.disconnect();
      } catch {
        // Los nodos ya se desconectaron.
      }
    };
  }

  // Un poco de aire para que no suene tan electrónico.
  ruido({
    inicio,
    dur: dur * 0.9,
    volumen: 0.035,
    tipo: "bandpass",
    freq: 2700,
    q: 1.4,
    ataque: 0.015,
  });
}

export function sonarSilbato(doble = true) {
  if (silenciado) return;
  if (doble) {
    soploSilbato(0, 0.14);
    soploSilbato(0.19, 0.34);
  } else {
    soploSilbato(0, 0.24);
  }
}

/** Patada al balón: golpe seco con un pequeño clic. */
export function sonarPatada() {
  if (silenciado) return;
  tono({ freq: 180, freqFinal: 55, dur: 0.16, tipo: "sine", volumen: 0.3, ataque: 0.004 });
  tono({ freq: 950, freqFinal: 260, dur: 0.055, tipo: "triangle", volumen: 0.09, ataque: 0.002 });
  ruido({ dur: 0.075, volumen: 0.16, tipo: "lowpass", freq: 1400, freqFinal: 350, ataque: 0.004 });
}

/** Gol: la red, la tribuna festejando y un acorde corto de alegría. */
export function sonarGol() {
  if (silenciado) return;
  ruido({ dur: 0.24, volumen: 0.12, tipo: "highpass", freq: 2200, freqFinal: 4200, ataque: 0.01 });
  ruido({ inicio: 0.06, dur: 1.8, volumen: 0.17, tipo: "bandpass", freq: 650, freqFinal: 1050, q: 0.5, ataque: 0.25 });
  ruido({ inicio: 0.12, dur: 1.5, volumen: 0.08, tipo: "bandpass", freq: 1500, freqFinal: 2100, q: 0.8, ataque: 0.35 });
  [523.25, 659.25, 783.99].forEach((f, i) => {
    tono({ inicio: 0.08 + i * 0.04, dur: 0.9, tipo: "triangle", freq: f, volumen: 0.055, ataque: 0.05 });
  });
}

/** Atajada: impacto del guante y el "uhhh" de la tribuna. */
export function sonarAtajada() {
  if (silenciado) return;
  tono({ freq: 200, freqFinal: 65, dur: 0.16, tipo: "sine", volumen: 0.28, ataque: 0.004 });
  ruido({ dur: 0.075, volumen: 0.18, tipo: "lowpass", freq: 1050, freqFinal: 300, ataque: 0.004 });
  ruido({ inicio: 0.05, dur: 0.7, volumen: 0.085, tipo: "bandpass", freq: 520, freqFinal: 280, q: 0.6, ataque: 0.16 });
  tono({ inicio: 0.06, freq: 233, freqFinal: 174, dur: 0.32, tipo: "triangle", volumen: 0.055, ataque: 0.05 });
}

/** Letra correcta: dos notas ascendentes y cortas. */
export function sonarAcierto(escala = 1) {
  if (silenciado) return;
  const v = Math.max(0, Math.min(1, escala));
  if (v <= 0) return;
  tono({ freq: 659.25, dur: 0.11, tipo: "triangle", volumen: 0.11 * v, ataque: 0.006 });
  tono({ inicio: 0.07, freq: 880, dur: 0.17, tipo: "triangle", volumen: 0.11 * v, ataque: 0.006 });
  tono({ inicio: 0.07, freq: 1760, dur: 0.12, tipo: "sine", volumen: 0.03 * v, ataque: 0.01 });
}

/** Letra incorrecta: dos notas graves que bajan. */
export function sonarFallo(escala = 1) {
  if (silenciado) return;
  const v = Math.max(0, Math.min(1, escala));
  if (v <= 0) return;
  tono({ freq: 196, freqFinal: 155, dur: 0.17, tipo: "triangle", volumen: 0.1 * v, ataque: 0.006 });
  tono({ inicio: 0.09, freq: 155, freqFinal: 110, dur: 0.2, tipo: "triangle", volumen: 0.085 * v, ataque: 0.006 });
}

/** Resbalón o caída: silbido de resbalada y golpe sordo contra el pasto. */
export function sonarCaida() {
  if (silenciado) return;
  ruido({ dur: 0.32, volumen: 0.055, tipo: "bandpass", freq: 1700, freqFinal: 420, q: 1.1, ataque: 0.03 });
  tono({ inicio: 0.08, freq: 125, freqFinal: 42, dur: 0.3, tipo: "sine", volumen: 0.32, ataque: 0.005 });
  ruido({ inicio: 0.08, dur: 0.17, volumen: 0.18, tipo: "lowpass", freq: 750, freqFinal: 180, ataque: 0.005 });
  tono({ inicio: 0.24, freq: 88, freqFinal: 46, dur: 0.16, tipo: "sine", volumen: 0.14, ataque: 0.005 });
}

/** Sirena de policía para el evento del pedido de captura. */
export function sonarSirena(retraso = 0) {
  const c = asegurarContexto();
  if (!c) return;
  const t0 = c.currentTime + Math.max(0, retraso);
  const dur = 1.25;

  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.12, t0 + 0.04);
  g.gain.setValueAtTime(0.12, t0 + dur - 0.18);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  g.connect(maestro);

  const capas = [
    ["triangle", 1, 0],
    ["sine", 0.25, 7],
  ];
  let vivas = capas.length;
  const pasos = 6;
  const paso = (dur - 0.1) / pasos;
  for (const [tipo, vol, det] of capas) {
    const osc = c.createOscillator();
    const og = c.createGain();
    osc.type = tipo;
    og.gain.value = vol;
    osc.frequency.setValueAtTime(720 + det, t0);
    for (let i = 1; i <= pasos; i++) {
      osc.frequency.linearRampToValueAtTime((i % 2 ? 980 : 720) + det, t0 + 0.1 + i * paso);
    }
    osc.connect(og);
    og.connect(g);
    osc.start(t0);
    osc.stop(t0 + dur + 0.04);
    osc.onended = () => {
      try {
        osc.disconnect();
        og.disconnect();
        vivas--;
        if (vivas === 0) g.disconnect();
      } catch {
        // Los nodos ya se desconectaron.
      }
    };
  }
}

/** Nave alienígena: zumbido que baja, rayo que sube y un golpe espacial. */
export function sonarAlien() {
  if (silenciado) return;
  tono({ freq: 1480, freqFinal: 300, dur: 0.75, tipo: "sawtooth", volumen: 0.04, ataque: 0.03 });
  tono({ freq: 740, freqFinal: 150, dur: 1.1, tipo: "sine", volumen: 0.075, ataque: 0.06 });
  tono({ freq: 1760, freqFinal: 1320, dur: 1.35, tipo: "sine", volumen: 0.032, ataque: 0.18 });
  ruido({ dur: 1.2, volumen: 0.045, tipo: "bandpass", freq: 1900, freqFinal: 900, q: 1.6, ataque: 0.25 });
  tono({ inicio: 1.5, freq: 210, freqFinal: 1500, dur: 0.55, tipo: "sine", volumen: 0.075, ataque: 0.04 });
  ruido({ inicio: 1.5, dur: 0.7, volumen: 0.08, tipo: "bandpass", freq: 750, freqFinal: 3200, q: 1.2, ataque: 0.12 });
  tono({ inicio: 2.0, freq: 180, freqFinal: 90, dur: 0.35, tipo: "triangle", volumen: 0.06, ataque: 0.05 });
}

/** Jingle de victoria: arpegio ascendente y acorde final. */
export function sonarVictoria() {
  if (silenciado) return;
  const notas = [
    [523.25, 0, 0.16],
    [659.25, 0.13, 0.16],
    [783.99, 0.26, 0.18],
    [1046.5, 0.41, 0.5],
  ];
  for (const [f, i, d] of notas) {
    tono({ inicio: i, freq: f, dur: d, tipo: "triangle", volumen: 0.12, ataque: 0.012 });
  }
  tono({ inicio: 0.41, freq: 783.99, dur: 0.5, tipo: "triangle", volumen: 0.055, ataque: 0.02 });
  tono({ inicio: 0.41, freq: 659.25, dur: 0.5, tipo: "sine", volumen: 0.045, ataque: 0.02 });
  tono({ inicio: 0.41, freq: 2093, dur: 0.35, tipo: "sine", volumen: 0.035, ataque: 0.02 });
}

/** Jingle de derrota: cuatro notas descendentes y apagadas. */
export function sonarDerrota() {
  if (silenciado) return;
  const notas = [
    [392, 0, 0.2],
    [349.23, 0.18, 0.2],
    [293.66, 0.36, 0.24],
    [220, 0.58, 0.46],
  ];
  for (const [f, i, d] of notas) {
    tono({ inicio: i, freq: f, dur: d, tipo: "triangle", volumen: 0.11, ataque: 0.018 });
  }
  tono({ inicio: 0.58, freq: 110, dur: 0.46, tipo: "sine", volumen: 0.07, ataque: 0.03 });
}

/** Empate: dos notas neutras e iguales. */
export function sonarEmpate() {
  if (silenciado) return;
  tono({ freq: 440, dur: 0.18, tipo: "triangle", volumen: 0.1, ataque: 0.012 });
  tono({ inicio: 0.16, freq: 440, dur: 0.24, tipo: "triangle", volumen: 0.1, ataque: 0.012 });
  tono({ inicio: 0.16, freq: 220, dur: 0.24, tipo: "sine", volumen: 0.05, ataque: 0.02 });
}
