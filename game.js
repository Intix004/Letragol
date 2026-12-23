// Interfaz y flujo de "Letragol". La lógica pura vive en logica.js.
import {
  LETRAS, PALABRAS, ZONAS, DIFICULTADES, PALABRAS_POR_TANDA, MAX_FALLOS,
  TIEMPO_RONDA, GOLES_PARA_GANAR, RONDAS_TRABADAS_PARA_EMPATE,
  normalizar, patron, estaCompleta, botEligeLetra, elegirPalabraBot,
  elegirMuestraPalabras, zonaAlAzar, nombreZona, resultadoPenal,
  EVENTOS_PENAL, sortearEventoPenal, elegirVictimaAlien, ganadorPorEventoFatal,
} from "./logica.js";
import {
  escapar, colorSeguro, nombreSeguro, svgPersonaje, svgPersonajeEspalda,
  svgArbitro, svgArcoMini, svgTribuna, svgBalonMundial,
  svgArcoPenal, svgLineasCampo, svgPelotaChica, svgFondoFestejo,
  svgPolicia, svgNaveAlien,
} from "./personajes.js";
import { CONFIG } from "./config.js";
import {
  iniciarSonido, sonarSilbato, sonarPatada, sonarGol, sonarAtajada,
  sonarAcierto, sonarFallo, sonarCaida, sonarSirena, sonarAlien,
  sonarVictoria, sonarDerrota, sonarEmpate,
} from "./sonido.js";

// Pausas de transición (ms) para leer el resultado antes de la siguiente acción.
const PAUSA_ARBITRO_MS = 3200;
const PAUSA_RONDA_MS = 3000;

// Los eventos duran al menos 5 segundos de escena antes de mostrar el cartel
// que explica con exactitud qué pasó; después el cartel queda un rato.
const ESCENA_EVENTO_MS = 5200;
const PAUSA_CARTEL_EVENTO_MS = 3800;

const $ = (sel) => document.querySelector(sel);
const pantalla = $("#pantalla");
const golesEl = { jugador: $("#goles-jugador"), bot: $("#goles-bot") };
const nombreJugadorEl = $("#nombre-jugador");
const nombreBotEl = $("#nombre-bot");
const rachaInfo = $("#racha-info");
const scoreEl = $("#score");

const estado = {
  fase: "inicio", // inicio | reglas | recomendaciones | setup | elegir | palabras | transicion | penal | animando | resultado | fin
  goles: { jugador: 0, bot: 0 },
  racha: 0, // rondas seguidas sin que nadie adivine
  config: null, // { dificultad, jugador:{nombre,primario,secundario}, bot:{...} }
  setup: null,
  ronda: null,
  penalti: null,
};

let tickId = null;
let timeoutAnim = null;

/* ===================== Ayudas generales ===================== */

function cfgJugador() { return estado.config.jugador; }
function cfgBot() { return estado.config.bot; }
function difActual() { return DIFICULTADES[estado.config?.dificultad] || DIFICULTADES.normal; }
function setCabecera(visible) {
  scoreEl.classList.toggle("oculto", !visible);
  rachaInfo.classList.toggle("oculto", !visible);
}

// En el penal y en la transición del árbitro se oculta toda la interfaz
// (marcador, títulos y textos) para dejar sólo la escena de juego.
function modoInmersivo(activo) {
  document.body.classList.toggle("modo-penal", Boolean(activo));
}

function actualizarMarcador() {
  golesEl.jugador.textContent = estado.goles.jugador;
  golesEl.bot.textContent = estado.goles.bot;
  nombreJugadorEl.textContent = (estado.config ? estado.config.jugador.nombre : "VOS").toUpperCase();
  nombreBotEl.textContent = (estado.config ? estado.config.bot.nombre : "BOT").toUpperCase();
  rachaInfo.textContent = `Primero en anotar ${GOLES_PARA_GANAR} goles`;
}

function detenerTick() {
  if (tickId) clearInterval(tickId);
  tickId = null;
}

function limpiarAnim() {
  if (timeoutAnim) clearTimeout(timeoutAnim);
  timeoutAnim = null;
}

/* ===================== Recomendaciones anónimas ===================== */

async function enviarRecomendacion(mensaje, alias) {
  const payload = {
    mensaje,
    alias: alias || "anónimo",
    juego: "Letragol",
    fecha: new Date().toISOString(),
  };

  if (CONFIG.endpointRecomendaciones) {
    const r = await fetch(CONFIG.endpointRecomendaciones, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!r.ok) throw new Error("HTTP " + r.status);
    return "enviada";
  }

  // FormSubmit acepta el token del formulario en lugar del email; así la
  // dirección de destino no queda expuesta en el código del navegador.
  const destinoFormSubmit = CONFIG.tokenFormSubmit || CONFIG.emailRecomendaciones;
  if (destinoFormSubmit) {
    const r = await fetch("https://formsubmit.co/ajax/" + encodeURIComponent(destinoFormSubmit), {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        ...payload,
        _subject: "Letragol · Nueva recomendación",
        _template: "table",
        _captcha: "false",
      }),
    });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const data = await r.json().catch(() => ({}));
    if (data.success === false || data.success === "false") throw new Error(data.message || "rechazado");
    return "enviada";
  }

  // Sin destino configurado: queda guardada solo en este dispositivo.
  try {
    const cola = JSON.parse(localStorage.getItem("letragol.recomendaciones") || "[]");
    cola.push(payload);
    localStorage.setItem("letragol.recomendaciones", JSON.stringify(cola));
  } catch {
    // Si el navegador bloquea el almacenamiento, no se pierde la partida.
  }
  return "local";
}

/* ===================== Pantalla principal ===================== */

function mostrarInicio() {
  detenerTick();
  limpiarAnim();
  modoInmersivo(false);
  estado.fase = "inicio";
  estado.ronda = null;
  estado.penalti = null;
  setCabecera(false);
  actualizarMarcador();
  const inicialCreador = escapar(
    (CONFIG.creador?.nombre || "Creador").trim().charAt(0).toUpperCase()
  );

  pantalla.innerHTML = `
    <div class="tarjeta menu">
      <div class="hero" id="hero-balon">${svgBalonMundial()}</div>
      <button class="btn principal" id="btn-nueva">Iniciar nueva partida</button>
      <button class="btn secundario" id="btn-reglas">📖 Cómo jugar</button>
      <button class="btn secundario" id="btn-recs">✉️ Buzón de sugerencias</button>
      <button class="btn secundario btn-creador" id="btn-creador">
        <span class="btn-avatar" aria-hidden="true">${inicialCreador}</span>
        Sobre el creador
      </button>
    </div>`;

  $("#btn-nueva").addEventListener("click", mostrarSetup);
  $("#btn-reglas").addEventListener("click", mostrarReglas);
  $("#btn-recs").addEventListener("click", mostrarRecomendaciones);
  $("#btn-creador").addEventListener("click", mostrarCreador);
}

function mostrarReglas() {
  detenerTick();
  limpiarAnim();
  modoInmersivo(false);
  estado.fase = "reglas";
  setCabecera(false);
  const difs = Object.values(DIFICULTADES)
    .map((d) => `<li><strong>${d.nombre}</strong> (${d.etiqueta}): ${d.descripcion}</li>`)
    .join("");
  pantalla.innerHTML = `
    <div class="tarjeta reglas">
      <h2>Cómo jugar a Letragol</h2>
      <ul>
        <li><strong>Objetivo:</strong> ser el primero en anotar <strong>${GOLES_PARA_GANAR} goles</strong> de penal.</li>
        <li><strong>Antes de jugar</strong> elegís la dificultad y creás tu personaje: nombre y dos colores (principal para camiseta y medias; secundario para mangas cortas, pantalón y botas). Lo mismo para el bot.</li>
        <li><strong>Cada ronda</strong> elegís una palabra de una tanda de ${PALABRAS_POR_TANDA} al azar; el bot elige otra de la lista. Cada uno intenta adivinar la del otro.</li>
        <li><strong>Ahorcado:</strong> ves la primera letra y guiones. Tenés <strong>1 minuto</strong> y hasta <strong>${MAX_FALLOS} fallos</strong>. El bot va diciendo letras al mismo tiempo.</li>
        <li><strong>Arriesgar palabra completa:</strong> si la escribís y la pegás, pateás vos; si la errás, perdés la ronda automáticamente y atajás vos.</li>
        <li>El primero en adivinar la palabra del otro <strong>patea el penal</strong>; el otro ataja.</li>
        <li><strong>Penal:</strong> el pateador elige una de las 6 zonas y el arquero elige a ciegas. Si coinciden en un lateral, es atajada. Si el pateador tira al centro y el arquero elige centro (arriba o abajo da igual), hay <strong>50% de atajada</strong>.</li>
        <li>Si hay <strong>gol</strong>, suma 1 el pateador. Si se erra el penal, no suma nadie y se vuelve a elegir palabras.</li>
        <li>Si pasan <strong>${RONDAS_TRABADAS_PARA_EMPATE} rondas seguidas</strong> sin que nadie adivine (se acaba el tiempo o los dos agotan los fallos), la partida termina en <strong>empate</strong> y hay que empezar una nueva.</li>
      </ul>
      <h2>Dificultades</h2>
      <ul>${difs}</ul>
      <button class="btn" id="reglas-volver">← VOLVER</button>
    </div>`;
  $("#reglas-volver").addEventListener("click", mostrarInicio);
}

function mostrarRecomendaciones() {
  detenerTick();
  limpiarAnim();
  modoInmersivo(false);
  estado.fase = "recomendaciones";
  setCabecera(false);

  const hayDestino = Boolean(
    CONFIG.endpointRecomendaciones || CONFIG.tokenFormSubmit || CONFIG.emailRecomendaciones
  );
  pantalla.innerHTML = `
    <div class="tarjeta recs">
      <h2>Sugerencias
        <small>Anónimas: sin registro ni login. Contá una idea, un bug o lo que quieras.</small>
      </h2>
      <textarea id="rec-texto" maxlength="600" rows="5" placeholder="Escribí tu recomendación..."></textarea>
      <div class="rec-meta">
        <span id="rec-cont">0/600</span>
        <span id="rec-modo">${hayDestino ? "Se envía de forma anónima" : "Guardado sólo en este dispositivo"}</span>
      </div>
      <input id="rec-alias" type="text" maxlength="20" placeholder="Apodo (opcional)" autocomplete="off">
      <button class="btn" id="rec-enviar">ENVIAR RECOMENDACIÓN</button>
      <p class="pista" id="rec-estado"></p>
      <button class="btn secundario" id="rec-volver">← VOLVER</button>
    </div>`;

  const texto = $("#rec-texto");
  const alias = $("#rec-alias");
  const cont = $("#rec-cont");
  const estadoEl = $("#rec-estado");
  const enviar = $("#rec-enviar");
  texto.addEventListener("input", () => { cont.textContent = `${texto.value.length}/600`; });
  $("#rec-volver").addEventListener("click", mostrarInicio);

  enviar.addEventListener("click", async () => {
    const mensaje = texto.value.trim();
    if (mensaje.length < 3) {
      estadoEl.textContent = "Escribí al menos unas palabras.";
      return;
    }
    enviar.disabled = true;
    estadoEl.textContent = "Enviando...";
    try {
      const r = await enviarRecomendacion(mensaje, alias.value.trim());
      if (r === "enviada") {
        estadoEl.textContent = "¡Gracias! Me llegó tu recomendación.";
      } else {
        estadoEl.textContent = "¡Gracias! Quedó guardada en este dispositivo. (Falta configurar el destino para que llegue al autor).";
      }
      texto.value = "";
      alias.value = "";
      cont.textContent = "0/600";
    } catch (e) {
      estadoEl.textContent = "No se pudo enviar (" + e.message + "). Probá de nuevo; tu texto sigue acá.";
    } finally {
      enviar.disabled = false;
    }
  });
}

/* ===================== Sobre el creador ===================== */

function mostrarCreador() {
  detenerTick();
  limpiarAnim();
  modoInmersivo(false);
  estado.fase = "creador";
  estado.ronda = null;
  estado.penalti = null;
  setCabecera(false);

  const creador = CONFIG.creador || {};
  const nombreCrudo = (creador.nombre || "Creador").trim() || "Creador";
  const nombre = escapar(nombreCrudo);
  const inicial = escapar(nombreCrudo.charAt(0).toUpperCase());
  const usuarioCrudo = creador.x || "";
  const usuario = escapar(usuarioCrudo);
  const urlPerfil = creador.xUrl || (
    usuarioCrudo
      ? `https://x.com/${encodeURIComponent(usuarioCrudo.replace(/^@/, ""))}`
      : ""
  );
  const url = escapar(urlPerfil);
  const aclaracion = escapar(creador.aclaracion || "Cuenta personal, no oficial.");

  const perfil = usuario && url
    ? `<a class="creador-x" href="${url}" target="_blank" rel="noopener noreferrer"
          aria-label="Abrir el perfil de ${usuario} en X (se abre en una pestaña nueva)">
        <svg class="creador-x-icono" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="currentColor" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
        </svg>
        <span class="creador-x-usuario">${usuario}</span>
        <span class="creador-x-flecha" aria-hidden="true">↗</span>
      </a>`
    : "";

  pantalla.innerHTML = `
    <div class="tarjeta creador">
      <div class="creador-avatar" aria-hidden="true">${inicial}</div>
      <div class="creador-etiqueta">Creador de Letragol</div>
      <h2 class="creador-nombre">${nombre}</h2>
      ${perfil}
      <p class="creador-nota">${aclaracion}</p>
      <button class="btn" id="creador-volver">← VOLVER</button>
    </div>`;

  $("#creador-volver").addEventListener("click", mostrarInicio);
}

/* ===================== Nueva partida: configuración ===================== */

function mostrarSetup() {
  detenerTick();
  limpiarAnim();
  modoInmersivo(false);
  estado.fase = "setup";
  estado.ronda = null;
  estado.penalti = null;
  setCabecera(false);
  estado.setup = {
    paso: 1,
    dificultad: "normal",
    jugador: { nombre: "", primario: "#2d9cdb", secundario: "#f2f2f2" },
    bot: { nombre: "", primario: "#eb5757", secundario: "#1b1b1b" },
  };
  renderSetup();
}

function renderSetup() {
  const s = estado.setup;
  if (!s) return;
  if (s.paso === 1) renderSetupDificultad();
  else if (s.paso === 2) renderSetupPersonaje("jugador");
  else renderSetupPersonaje("bot");
}

function renderSetupDificultad() {
  const s = estado.setup;
  const cards = Object.values(DIFICULTADES).map((d) => `
    <button class="dif ${s.dificultad === d.id ? "sel" : ""}" data-dif="${d.id}">
      <span class="dif-eti">${d.etiqueta}</span>
      <strong>${d.nombre}</strong>
      <small>${d.descripcion}</small>
    </button>`).join("");

  pantalla.innerHTML = `
    <div class="tarjeta setup">
      <div class="pasos">PASO 1 DE 3</div>
      <h2>Elegí la dificultad <small>Define lo rápido y certero que juega el bot.</small></h2>
      <div class="dificultades">${cards}</div>
      <button class="btn" id="setup-sig">SIGUIENTE</button>
      <button class="btn secundario" id="setup-volver">← VOLVER AL INICIO</button>
    </div>`;

  $("#setup-sig").addEventListener("click", () => { s.paso = 2; renderSetup(); });
  $("#setup-volver").addEventListener("click", mostrarInicio);
  pantalla.querySelectorAll(".dif").forEach((b) => {
    b.addEventListener("click", () => { s.dificultad = b.dataset.dif; renderSetupDificultad(); });
  });
}

function guardarSetupPersonaje(lado) {
  const s = estado.setup;
  const nombre = $("#in-nombre");
  const prim = $("#in-primario");
  const sec = $("#in-secundario");
  if (!s || !nombre || !prim || !sec) return;
  s[lado] = {
    nombre: nombre.value.trim().slice(0, 12),
    primario: colorSeguro(prim.value),
    secundario: colorSeguro(sec.value),
  };
}

function renderSetupPersonaje(lado) {
  const s = estado.setup;
  const esJugador = lado === "jugador";
  const c = s[lado];
  const paso = esJugador ? 2 : 3;

  pantalla.innerHTML = `
    <div class="tarjeta setup">
      <div class="pasos">PASO ${paso} DE 3</div>
      <h2>${esJugador ? "Tu personaje" : "Tu rival (el bot)"}
        <small>${esJugador ? "Así te van a ver en la cancha." : "Elegile nombre y colores como si fuera un jugador más."}</small>
      </h2>
      <div class="preview" id="preview">
        <div class="retrato">${svgPersonaje(c, { esBot: !esJugador })}</div>
      </div>
      <label class="campo">Nombre
        <input id="in-nombre" type="text" maxlength="12" value="${escapar(c.nombre)}"
               placeholder="${esJugador ? "Ej: Leo" : "Ej: Robo"}" autocomplete="off"
               required aria-describedby="error-nombre">
        <span class="error-campo" id="error-nombre" role="alert"></span>
      </label>
      <div class="colores">
        <label class="color-campo"><span>Principal <small>camiseta y medias</small></span>
          <input id="in-primario" type="color" value="${colorSeguro(c.primario)}">
        </label>
        <label class="color-campo"><span>Secundario <small>mangas, pantalón y botas</small></span>
          <input id="in-secundario" type="color" value="${colorSeguro(c.secundario)}">
        </label>
      </div>
      ${!esJugador ? '<button class="btn secundario" id="btn-aleatorio">🎲 COLORES AL AZAR</button>' : ""}
      <button class="btn" id="setup-sig">${esJugador ? "SIGUIENTE" : "¡A JUGAR!"}</button>
      <button class="btn secundario" id="setup-atras">← ATRÁS</button>
    </div>`;

  const nombre = $("#in-nombre");
  const prim = $("#in-primario");
  const sec = $("#in-secundario");
  const preview = $("#preview");
  const errorNombre = $("#error-nombre");

  const refrescar = () => {
    preview.innerHTML = `<div class="retrato">${svgPersonaje(
      { nombre: nombre.value, primario: prim.value, secundario: sec.value },
      { esBot: !esJugador }
    )}</div>`;
    // Si el nombre está completo, se limpia el error mientras escribe.
    if (nombre.value.trim()) {
      nombre.classList.remove("invalido");
      nombre.removeAttribute("aria-invalid");
      errorNombre.textContent = "";
    }
  };

  const validarNombre = () => {
    if (nombre.value.trim()) {
      nombre.classList.remove("invalido");
      nombre.removeAttribute("aria-invalid");
      errorNombre.textContent = "";
      return true;
    }
    nombre.classList.add("invalido");
    nombre.setAttribute("aria-invalid", "true");
    errorNombre.textContent = "Obligatorio: escribí un nombre para continuar.";
    nombre.focus();
    return false;
  };

  nombre.addEventListener("input", refrescar);
  prim.addEventListener("input", refrescar);
  sec.addEventListener("input", refrescar);

  if (!esJugador) {
    $("#btn-aleatorio").addEventListener("click", () => {
      const azar = () => "#" + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, "0");
      prim.value = azar();
      sec.value = azar();
      refrescar();
    });
  }

  $("#setup-atras").addEventListener("click", () => {
    guardarSetupPersonaje(lado);
    s.paso = esJugador ? 1 : 2;
    renderSetup();
  });

  $("#setup-sig").addEventListener("click", () => {
    if (!validarNombre()) return;
    guardarSetupPersonaje(lado);
    if (esJugador) { s.paso = 3; renderSetup(); }
    else iniciarPartida();
  });
}

function iniciarPartida() {
  const s = estado.setup;
  estado.config = {
    dificultad: DIFICULTADES[s.dificultad] ? s.dificultad : "normal",
    jugador: {
      nombre: nombreSeguro(s.jugador.nombre, "VOS"),
      primario: colorSeguro(s.jugador.primario, "#2d9cdb"),
      secundario: colorSeguro(s.jugador.secundario, "#f2f2f2"),
    },
    bot: {
      nombre: nombreSeguro(s.bot.nombre, "BOT"),
      primario: colorSeguro(s.bot.primario, "#eb5757"),
      secundario: colorSeguro(s.bot.secundario, "#1b1b1b"),
    },
  };
  estado.setup = null;
  estado.goles = { jugador: 0, bot: 0 };
  estado.racha = 0;
  setCabecera(true);
  actualizarMarcador();
  mostrarElegir(`Dificultad: ${DIFICULTADES[estado.config.dificultad].nombre}. ¡Que empiece el partido!`);
}

/* ===================== Elegir palabra (10 al azar) ===================== */

function mostrarElegir(mensaje = "") {
  detenerTick();
  limpiarAnim();
  modoInmersivo(false);
  estado.fase = "elegir";
  estado.ronda = null;
  estado.penalti = null;
  setCabecera(true);
  actualizarMarcador();

  const muestra = elegirMuestraPalabras(PALABRAS, PALABRAS_POR_TANDA);
  const botones = muestra.map(
    (p) => `<button class="palabra-btn" data-palabra="${p}">${p}</button>`
  ).join("");

  pantalla.innerHTML = `
    <div class="tarjeta">
      <h2>Elegí tu palabra
        <small>Te salen ${PALABRAS_POR_TANDA} al azar. La tiene que adivinar ${escapar(cfgBot().nombre)}.</small>
      </h2>
      ${mensaje ? `<div class="aviso">${mensaje}</div>` : ""}
      <div class="grid-palabras tanda" id="grid-palabras">${botones}</div>
    </div>`;

  $("#grid-palabras").addEventListener("click", (e) => {
    const b = e.target.closest(".palabra-btn");
    if (!b) return;
    iniciarRondaPalabras(b.dataset.palabra);
  });
}

/* ===================== Ronda de palabras ===================== */

function iniciarRondaPalabras(palabraJugador) {
  const palabraBot = elegirPalabraBot(PALABRAS, palabraJugador);
  const ahora = performance.now();
  const d = difActual();
  estado.ronda = {
    palabraJugador, // la que el bot debe adivinar
    palabraBot, // la que el jugador debe adivinar
    letrasJugador: new Set(),
    letrasBot: new Set(),
    erroresJugador: 0,
    erroresBot: 0,
    finEn: ahora + TIEMPO_RONDA * 1000,
    botProx: ahora + d.esperaMin * 0.8 + Math.random() * (d.esperaMax - d.esperaMin) * 0.8,
    resuelta: false,
    mensaje: "",
    evento: null, // último aviso del bot, visible en la ronda
    motivoFallo: "", // por qué terminó una ronda sin que nadie adivinara
  };
  estado.fase = "palabras";
  estado.penalti = null;
  sonarSilbato(false);
  renderRondaPalabras();
  arrancarTick();
  actualizarMarcador();
}

function arrancarTick() {
  detenerTick();
  tickId = setInterval(tick, 100);
}

function tick() {
  const r = estado.ronda;
  if (estado.fase !== "palabras" || !r || r.resuelta) return;
  const ahora = performance.now();
  if (ahora >= r.finEn) {
    const nb = cfgBot().nombre;
    const detalles = [];
    if (r.erroresJugador >= MAX_FALLOS) detalles.push("vos ya te habías quedado sin fallos");
    if (r.erroresBot >= MAX_FALLOS) detalles.push(`${nb} se quedó sin fallos`);
    r.motivoFallo = "Se terminó el tiempo de la ronda" +
      (detalles.length ? ` (${detalles.join(" y ")}).` : ".");
    rondaFallida();
    return;
  }
  if (ahora >= r.botProx && r.erroresBot < MAX_FALLOS) {
    intentoBot();
    if (!r.resuelta && estado.ronda === r) {
      const d = difActual();
      r.botProx = ahora + d.esperaMin + Math.random() * (d.esperaMax - d.esperaMin);
    }
  }
  if (estado.fase === "palabras") actualizarTimer();
}

function renderRondaPalabras() {
  limpiarAnim();
  modoInmersivo(false);
  const j = cfgJugador();
  const b = cfgBot();

  pantalla.innerHTML = `
    <div class="ronda">
      <div class="timer" id="timer">⏱ 1:00</div>
      <div class="duelo">
        <div class="duelo-pj" id="duelo-jugador">
          <div class="bubble"><span></span><span></span><span></span></div>
          <div class="retrato">${svgPersonaje(j)}</div>
          <div class="name-tag">${escapar(j.nombre)}</div>
        </div>
        <div class="vs-mini">VS</div>
        <div class="duelo-pj bot" id="duelo-bot">
          <div class="bubble"><span></span><span></span><span></span></div>
          <div class="retrato">${svgPersonaje(b, { esBot: true })}</div>
          <div class="name-tag">${escapar(b.nombre)}</div>
        </div>
      </div>
      <div class="evento-ronda vacio" id="evento-ronda" aria-live="polite"></div>
      <div class="paneles">
        <section class="panel">
          <h2>TU PALABRA <small>La tiene que adivinar ${escapar(b.nombre)}</small></h2>
          <div class="patron" id="patron-bot"></div>
          <div class="fallos" id="fallos-bot"></div>
          <div class="chips" id="chips-bot"></div>
        </section>
        <section class="panel">
          <h2>PALABRA DE ${escapar(b.nombre.toUpperCase())} <small>La tenés que adivinar vos</small></h2>
          <div class="patron" id="patron-jugador"></div>
          <div class="fallos" id="fallos-jugador"></div>
          <div class="chips" id="chips-jugador"></div>
        </section>
      </div>
      <div class="teclado" id="teclado"></div>
      <div class="riesgo">
        <input id="input-riesgo" type="text" autocomplete="off" autocapitalize="characters"
               spellcheck="false" placeholder="¿Arriesgar palabra completa?">
        <button class="btn" id="btn-riesgo">ARRIESGAR</button>
      </div>
      <div class="pista" id="pista"></div>
    </div>`;

  const teclado = $("#teclado");
  teclado.innerHTML = LETRAS.map(
    (l) => `<button class="tecla" data-letra="${l}">${l}</button>`
  ).join("");

  teclado.addEventListener("click", (e) => {
    const boton = e.target.closest(".tecla");
    if (!boton) return;
    adivinarLetra(boton.dataset.letra);
  });

  $("#btn-riesgo").addEventListener("click", arriesgarPalabra);
  $("#input-riesgo").addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      arriesgarPalabra();
    }
  });

  actualizarRondaPalabras();
}

function actualizarTimer() {
  const r = estado.ronda;
  const el = $("#timer");
  if (!el || !r) return;
  const rest = Math.max(0, Math.ceil((r.finEn - performance.now()) / 1000));
  const m = Math.floor(rest / 60);
  const s = rest % 60;
  el.textContent = `⏱ ${m}:${String(s).padStart(2, "0")}`;
  el.classList.toggle("poco", rest <= 10);
}

function pintarDuelo() {
  const r = estado.ronda;
  if (!r) return;
  const estados = [
    ["duelo-jugador", r.erroresJugador >= MAX_FALLOS],
    ["duelo-bot", r.erroresBot >= MAX_FALLOS],
  ];
  for (const [id, fuera] of estados) {
    const w = document.getElementById(id);
    if (!w) continue;
    w.classList.toggle("fuera", fuera);
    const burbuja = w.querySelector(".bubble");
    if (burbuja) {
      burbuja.innerHTML = fuera ? "✖" : "<span></span><span></span><span></span>";
    }
  }
}

function actualizarEventoRonda() {
  const r = estado.ronda;
  const el = $("#evento-ronda");
  if (!el || !r) return;
  if (!r.evento) {
    el.className = "evento-ronda vacio";
    el.innerHTML = "";
    return;
  }
  const bien = r.evento.tipo === "bien";
  el.className = `evento-ronda ${bien ? "bien" : "mal"}`;
  el.innerHTML = `<span class="evento-icono" aria-hidden="true">${bien ? "✔" : "✖"}</span>
    <span class="evento-texto">${r.evento.texto}</span>`;
}

function actualizarPista() {
  const r = estado.ronda;
  const el = $("#pista");
  if (!el || !r) return;
  if (r.mensaje) {
    el.textContent = r.mensaje;
  } else if (r.erroresJugador >= MAX_FALLOS) {
    el.textContent = `Te quedaste sin fallos: ${cfgBot().nombre} sigue intentando...`;
  } else if (r.erroresBot >= MAX_FALLOS) {
    el.textContent = `${cfgBot().nombre} se quedó sin fallos: ¡aprovechá y adiviná vos!`;
  } else {
    el.textContent = "Tocá las letras para adivinar la palabra del bot.";
  }
}

function actualizarRondaPalabras() {
  const r = estado.ronda;
  if (!r) return;
  const pBot = $("#patron-bot");
  const pJug = $("#patron-jugador");
  if (!pBot || !pJug) return;

  pBot.textContent = patron(r.palabraJugador, r.letrasBot);
  pJug.textContent = patron(r.palabraBot, r.letrasJugador);

  const fBot = $("#fallos-bot");
  fBot.textContent = `Fallos de ${cfgBot().nombre}: ${r.erroresBot}/${MAX_FALLOS}` +
    (r.erroresBot >= MAX_FALLOS ? " · sin intentos" : "");
  fBot.classList.toggle("lleno", r.erroresBot >= MAX_FALLOS);

  const fJug = $("#fallos-jugador");
  fJug.textContent = `Tus fallos: ${r.erroresJugador}/${MAX_FALLOS}` +
    (r.erroresJugador >= MAX_FALLOS ? " · sin intentos" : "");
  fJug.classList.toggle("lleno", r.erroresJugador >= MAX_FALLOS);

  const chips = (set, palabra) =>
    [...set].map(
      (l) => `<span class="chip ${palabra.includes(l) ? "bien" : "mal"}">${l}</span>`
    ).join("");
  $("#chips-bot").innerHTML = chips(r.letrasBot, r.palabraJugador);
  $("#chips-jugador").innerHTML = chips(r.letrasJugador, r.palabraBot);

  const sinIntentos = r.erroresJugador >= MAX_FALLOS || r.resuelta;
  for (const boton of document.querySelectorAll(".tecla")) {
    const l = boton.dataset.letra;
    if (r.letrasJugador.has(l)) {
      boton.classList.add("usada");
      boton.classList.add(r.palabraBot.includes(l) ? "bien" : "mal");
    }
    boton.disabled = r.letrasJugador.has(l) || sinIntentos;
  }
  const input = $("#input-riesgo");
  const btn = $("#btn-riesgo");
  if (input && btn) {
    input.disabled = sinIntentos;
    btn.disabled = sinIntentos;
  }
  actualizarTimer();
  actualizarEventoRonda();
  actualizarPista();
  pintarDuelo();
}

function adivinarLetra(letra) {
  const r = estado.ronda;
  if (estado.fase !== "palabras" || !r || r.resuelta) return;
  if (r.erroresJugador >= MAX_FALLOS || r.letrasJugador.has(letra)) return;

  r.letrasJugador.add(letra);
  if (r.palabraBot.includes(letra)) {
    sonarAcierto();
    if (estaCompleta(r.palabraBot, r.letrasJugador)) {
      ganadorRonda("jugador");
      return;
    }
    r.mensaje = `¡Bien! La letra ${letra} está en la palabra.`;
  } else {
    r.erroresJugador++;
    sonarFallo();
    r.mensaje = `La letra ${letra} no está. Fallos: ${r.erroresJugador}/${MAX_FALLOS}.`;
    if (r.erroresJugador >= MAX_FALLOS) {
      if (r.erroresBot >= MAX_FALLOS) {
        r.motivoFallo = `Vos dijiste «${letra}» y te equivocaste por ${MAX_FALLOS}ª vez.`;
        rondaFallida();
        return;
      }
      r.mensaje = "Te quedaste sin fallos. El bot sigue intentando...";
    }
  }
  actualizarRondaPalabras();
}

function arriesgarPalabra() {
  const r = estado.ronda;
  if (estado.fase !== "palabras" || !r || r.resuelta) return;
  if (r.erroresJugador >= MAX_FALLOS) return;

  const input = $("#input-riesgo");
  const intento = normalizar(input.value);
  if (!intento) {
    r.mensaje = "Escribí una palabra para arriesgar.";
    actualizarPista();
    return;
  }
  if (intento === r.palabraBot) {
    sonarAcierto();
    ganadorRonda("jugador");
    return;
  }

  // Falló la palabra completa: pierde automáticamente y le toca atajar.
  sonarFallo();
  r.resuelta = true;
  detenerTick();
  estado.racha = 0;
  const nb = escapar(cfgBot().nombre);
  mostrarTransicion({
    tipo: "arbitro",
    pateador: "bot",
    titulo: "¡Se equivocó la palabra!",
    lineas: [
      `Escribiste <strong>${escapar(intento)}</strong> y no era.`,
      `La palabra de ${nb} era <strong>${escapar(r.palabraBot)}</strong>.`,
      `Tu palabra era <strong>${escapar(r.palabraJugador)}</strong>.`,
    ],
    pie: `El árbitro pita y señala el arco: patea ${nb} y atajás vos.`,
  });
}

function intentoBot() {
  const r = estado.ronda;
  if (!r || r.resuelta || estado.fase !== "palabras") return;
  if (r.erroresBot >= MAX_FALLOS) return;

  const letra = botEligeLetra(r.palabraJugador, r.letrasBot, Math.random, difActual().probAcierto);
  if (!letra) return;

  const nombreBot = cfgBot().nombre;
  const nb = escapar(nombreBot);
  r.letrasBot.add(letra);
  if (r.palabraJugador.includes(letra)) {
    sonarAcierto(0.55);
    r.evento = { tipo: "bien", texto: `${nb} dijo «${letra}» y acertó.` };
    if (estaCompleta(r.palabraJugador, r.letrasBot)) {
      ganadorRonda("bot");
      return;
    }
    r.mensaje = `${nombreBot} dijo ${letra}: ¡la pegó!`;
  } else {
    r.erroresBot++;
    sonarFallo(0.5);
    r.evento = { tipo: "mal", texto: `${nb} dijo «${letra}» y se equivocó (${r.erroresBot}/${MAX_FALLOS}).` };
    r.mensaje = `${nombreBot} dijo ${letra}: falló (${r.erroresBot}/${MAX_FALLOS}).`;
    if (r.erroresBot >= MAX_FALLOS) {
      if (r.erroresJugador >= MAX_FALLOS) {
        r.motivoFallo = `${nombreBot} dijo «${letra}» y se equivocó por ${MAX_FALLOS}ª vez: agotó sus intentos.`;
        rondaFallida();
        return;
      }
      r.mensaje = `${nombreBot} se quedó sin fallos: dijo «${letra}» y se equivocó. ¡Aprovechá y adiviná vos!`;
    }
  }
  actualizarRondaPalabras();
}

function ganadorRonda(quien) {
  const r = estado.ronda;
  if (!r || r.resuelta) return;
  r.resuelta = true;
  detenerTick();
  estado.racha = 0;
  const nb = escapar(cfgBot().nombre);

  if (quien === "jugador") {
    mostrarTransicion({
      tipo: "arbitro",
      pateador: "jugador",
      titulo: "¡Adivinaste primero!",
      lineas: [
        `La palabra de ${nb} era <strong>${escapar(r.palabraBot)}</strong>.`,
        `${nb} no llegó a adivinar tu palabra: era <strong>${escapar(r.palabraJugador)}</strong>.`,
      ],
      pie: "El árbitro pita y señala el arco: ¡penal para vos!",
    });
  } else {
    mostrarTransicion({
      tipo: "arbitro",
      pateador: "bot",
      titulo: `¡${nb} adivinó primero!`,
      lineas: [
        `Tu palabra era <strong>${escapar(r.palabraJugador)}</strong> y la adivinó ${nb}.`,
        `La palabra de ${nb} que tenías que adivinar era <strong>${escapar(r.palabraBot)}</strong>.`,
      ],
      pie: `El árbitro pita y señala el arco: patea ${nb} y atajás vos.`,
    });
  }
}

function rondaFallida() {
  const r = estado.ronda;
  if (!r || r.resuelta) return;
  r.resuelta = true;
  detenerTick();
  estado.racha++;
  actualizarMarcador();

  const nb = escapar(cfgBot().nombre);
  const racha = estado.racha;
  const empate = racha >= RONDAS_TRABADAS_PARA_EMPATE;
  const lineas = [
    escapar(r.motivoFallo || "Nadie adivinó la palabra a tiempo."),
    `Tu palabra era <strong>${escapar(r.palabraJugador)}</strong>.`,
    `La palabra de ${nb} era <strong>${escapar(r.palabraBot)}</strong>.`,
  ];

  mostrarTransicion({
    tipo: "ronda",
    titulo: empate ? "Nadie adivinó: ¡empate!" : "Nadie adivinó la palabra",
    lineas,
    pie: empate
      ? `${RONDAS_TRABADAS_PARA_EMPATE} rondas seguidas sin adivinar: la partida termina en empate.`
      : `Rondas seguidas sin adivinar: ${racha}/${RONDAS_TRABADAS_PARA_EMPATE}. Elijan palabras de nuevo.`,
    espera: empate ? 3200 : PAUSA_RONDA_MS,
    alTerminar: () => {
      if (empate) {
        mostrarFin(
          "empate",
          `Nadie adivinó ${RONDAS_TRABADAS_PARA_EMPATE} rondas seguidas. La partida terminó en empate: empezá una nueva.`
        );
      } else {
        mostrarElegir(
          `Nadie adivinó la palabra. Elijan de nuevo (${racha}/${RONDAS_TRABADAS_PARA_EMPATE} rondas seguidas sin adivinar).`
        );
      }
    },
  });
}

/* ===================== Transición con árbitro ===================== */

function mostrarTransicion({
  tipo = "ronda",
  pateador = null,
  titulo = "",
  lineas = [],
  pie = "",
  espera = PAUSA_RONDA_MS,
  alTerminar = null,
}) {
  detenerTick();
  limpiarAnim();
  modoInmersivo(true);
  estado.fase = "transicion";
  estado.ronda = null;
  estado.penalti = null;
  setCabecera(false);

  const esArbitro = tipo === "arbitro";
  pantalla.innerHTML = `
    <div class="escena-transicion ${esArbitro ? "con-arbitro" : "sin-arbitro"}">
      <div class="tribuna transicion-tribuna" aria-hidden="true">${svgTribuna()}</div>
      <div class="transicion-contenido">
        <div class="transicion-info">
          <h2 class="transicion-titulo">${titulo}</h2>
          <div class="transicion-lineas">${lineas.map((l) => `<p>${l}</p>`).join("")}</div>
        </div>
        ${esArbitro ? `<div class="arbitro-escena" aria-hidden="true">
            <div class="arbitro-dibujo">${svgArbitro()}</div>
            <div class="arco-mini-dibujo">${svgArcoMini()}</div>
          </div>` : `<div class="transicion-icono" aria-hidden="true">⚽</div>`}
        ${pie ? `<p class="transicion-pie">${pie}</p>` : ""}
        <div class="transicion-barra" aria-hidden="true"><span style="animation-duration:${espera}ms"></span></div>
      </div>
    </div>`;

  // El árbitro pita antes de señalar el arco: silbato doble.
  if (esArbitro) sonarSilbato(true);

  timeoutAnim = setTimeout(() => {
    timeoutAnim = null;
    if (estado.fase !== "transicion") return;
    if (pateador) iniciarPenal(pateador);
    else if (typeof alTerminar === "function") alTerminar();
  }, espera);
}

/* ===================== Penal ===================== */

/** Arma el aviso del evento sorteado, con los nombres ya escapados. */
function armarEventoPenal(tipo, { zonaPateador, nombreP, nombreA, victimaAlien = null, nombreGanador = "" }) {
  const nP = escapar(nombreP);
  const nA = escapar(nombreA);
  const nG = escapar(nombreGanador);

  if (tipo === "ligamentos") {
    const aviso = `¡Oh no, ${nP} se ha roto los ligamentos cruzados y ya no puede continuar!`;
    return {
      ...EVENTOS_PENAL.ligamentos,
      tipo,
      icono: "🚑",
      titulo: "¡Rotura de ligamentos!",
      aviso,
      final: `${aviso} ${nP} no pudo seguir jugando. Ganó ${nG}.`,
    };
  }
  if (tipo === "muerte") {
    const aviso = `¡Oh no, ${nP} se ha lesionado y fue más grave de lo pensado. ${nP} ha muerto!`;
    return {
      ...EVENTOS_PENAL.muerte,
      tipo,
      icono: "💀",
      titulo: "¡Tragedia en la cancha!",
      aviso,
      final: `${aviso} Ganó ${nG}.`,
    };
  }
  if (tipo === "resbalon") {
    const porArriba = zonaPateador[0] === "C";
    return {
      ...EVENTOS_PENAL.resbalon,
      tipo,
      icono: "💦",
      titulo: "¡Se resbaló!",
      aviso: porArriba
        ? `¡${nP} se resbaló con el pasto y la mandó por arriba del arco!`
        : `¡${nP} se resbaló con el pasto y la mandó al costado del arco!`,
    };
  }
  if (tipo === "policia") {
    const aviso = `¡${nP} tenía pedido de captura y la policía se lo llevó! La victoria es para ${nG}.`;
    return {
      ...EVENTOS_PENAL.policia,
      tipo,
      icono: "🚓",
      titulo: "¡Pedido de captura!",
      aviso,
      final: aviso,
    };
  }
  if (tipo === "alien") {
    const victima = victimaAlien === "arquero" ? "arquero" : "pateador";
    const nV = victima === "arquero" ? nA : nP;
    const rol = victima === "arquero" ? "el arquero" : "el pateador";
    const aviso = `¡Una nave alienígena se llevó a ${nV}, ${rol}!`;
    return {
      ...EVENTOS_PENAL.alien,
      tipo,
      victima,
      icono: "🛸",
      titulo: "¡Abducción alienígena!",
      aviso,
      final: `${aviso} Ganó ${nG}, que siguió en la cancha.`,
    };
  }
  return {
    ...EVENTOS_PENAL.distraido,
    tipo: "distraido",
    icono: "💭",
    titulo: "Arquero distraído",
    aviso: `El arquero ${nA} tenía problemas personales y se distrajo: no se movió.`,
  };
}

/** Hace saltar en la escena del penal el cartel que avisa el evento. */
function mostrarCartelEvento(evento) {
  const cartel = $("#cartel-evento");
  if (!cartel || !evento) return;
  cartel.dataset.tipo = evento.tipo;
  cartel.innerHTML = `
    <span class="cartel-icono" aria-hidden="true">${evento.icono}</span>
    <div class="cartel-cuerpo">
      <strong class="cartel-titulo">${evento.titulo}</strong>
      <p class="cartel-mensaje">${evento.aviso}</p>
    </div>`;
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (document.body.contains(cartel)) cartel.classList.add("visible");
    });
  });
}

function iniciarPenal(pateador) {
  detenerTick();
  limpiarAnim();
  modoInmersivo(true);
  estado.fase = "penal";
  estado.ronda = null;
  estado.penalti = {
    pateador,
    arquero: pateador === "jugador" ? "bot" : "jugador",
  };
  setCabecera(false);
  renderPenal();
}

function renderPenal() {
  const pen = estado.penalti;
  if (!pen) return;
  const esPateador = pen.pateador === "jugador";
  const cfgP = esPateador ? cfgJugador() : cfgBot();
  const cfgA = esPateador ? cfgBot() : cfgJugador();

  // Las zonas no muestran texto: toda la escena queda sólo con personajes,
  // pelota, arco y tribuna. El nombre de cada zona va en aria-label.
  const zonasHTML = ZONAS.map(
    (z) => `<button class="zona" type="button" data-zona="${z.id}" aria-label="${z.nombre}"></button>`
  ).join("");

  pantalla.innerHTML = `
    <div class="escena-penal" id="escena-penal">
      <div class="tribuna" aria-hidden="true">${svgTribuna()}</div>
      <div class="campo-lineas" aria-hidden="true">${svgLineasCampo()}</div>
      <div class="campo-penal">
        <div class="arco" id="arco">
          <div class="arco-red" aria-hidden="true">${svgArcoPenal()}</div>
          <div class="zonas" id="zonas">${zonasHTML}</div>
          <div class="arquero" id="arquero">${svgPersonaje(cfgA, { esBot: pen.arquero === "bot", arquero: true })}</div>
        </div>
      </div>
      <div class="pelota" id="pelota" aria-hidden="true">${svgPelotaChica()}</div>
      <div class="pateador" id="pateador">${svgPersonajeEspalda(cfgP, { esBot: pen.pateador === "bot" })}</div>
      <div class="cartel-evento" id="cartel-evento" role="alert" aria-live="assertive"></div>
    </div>`;

  // Medidas reales de la escena para las animaciones de los eventos
  // (la policía camina y la nave alienígena se lleva a alguien).
  const escenaPenal = $("#escena-penal");
  if (escenaPenal) {
    escenaPenal.style.setProperty("--ancho-escena", `${escenaPenal.clientWidth}px`);
    escenaPenal.style.setProperty("--alto-escena", `${escenaPenal.clientHeight}px`);
  }

  $("#arco").addEventListener("click", (e) => {
    const b = e.target.closest(".zona");
    if (!b || estado.fase !== "penal") return;
    resolverPenalHumano(b.dataset.zona);
  });
}

function resolverPenalHumano(zonaHumana) {
  const pen = estado.penalti;
  if (!pen || estado.fase !== "penal") return;

  let zonaPateador;
  let zonaArquero;
  if (pen.pateador === "jugador") {
    zonaPateador = zonaHumana;
    zonaArquero = zonaAlAzar();
  } else {
    zonaPateador = zonaAlAzar();
    zonaArquero = zonaHumana;
  }

  const nombreP = (pen.pateador === "jugador" ? cfgJugador() : cfgBot()).nombre;
  const nombreA = (pen.arquero === "jugador" ? cfgJugador() : cfgBot()).nombre;
  const tipoEvento = sortearEventoPenal();
  const victimaAlien = tipoEvento === "alien" ? elegirVictimaAlien() : null;

  // El evento manda sobre el resultado normal del tiro.
  let resultado = resultadoPenal(zonaPateador, zonaArquero);
  let evento = null;
  let ganadorFatal = null;
  let nombreGanador = "";
  if (tipoEvento) {
    const datosEvento = EVENTOS_PENAL[tipoEvento];
    if (datosEvento.fatal) {
      // Los eventos fatales definen en logica.js quién se queda con la partida.
      ganadorFatal = ganadorPorEventoFatal(tipoEvento, victimaAlien, pen.pateador);
      nombreGanador = ganadorFatal === "jugador" ? cfgJugador().nombre : cfgBot().nombre;
      resultado = "evento";
    } else if (tipoEvento === "distraido") {
      resultado = "gol"; // el arquero no se mueve
    } else if (tipoEvento === "resbalon") {
      resultado = "errado"; // se va afuera
    }
    evento = armarEventoPenal(tipoEvento, {
      zonaPateador, nombreP, nombreA, victimaAlien, nombreGanador,
    });
  }

  pen.zonaPateador = zonaPateador;
  pen.zonaArquero = zonaArquero;
  pen.evento = evento;
  pen.resultado = resultado;

  if (resultado === "gol") {
    estado.goles[pen.pateador]++;
    actualizarMarcador();
  }

  estado.fase = "animando";
  const arco = $("#arco");
  if (arco) {
    for (const b of arco.querySelectorAll(".zona")) b.disabled = true;
    const elegida = arco.querySelector(`.zona[data-zona="${zonaHumana}"]`);
    if (elegida) elegida.classList.add("elegida");
  }

  animarPenal(pen);

  if (evento) {
    // Primero se ve la escena completa (al menos 5 segundos); recién después
    // salta el cartel que explica con exactitud qué ocurrió. Luego se pasa al
    // resultado del penal o al final de la partida si el evento fue fatal.
    timeoutAnim = setTimeout(() => {
      if (estado.fase !== "animando") return;
      mostrarCartelEvento(evento);
      timeoutAnim = setTimeout(() => {
        if (estado.fase !== "animando") return;
        if (evento.fatal) {
          mostrarFin(ganadorFatal, evento.final, {
            sinFestejo: true,
            titulo: `🏆 ¡GANÓ ${escapar(nombreGanador)}!`,
          });
        } else {
          estado.fase = "resultado";
          renderResultadoPenal();
        }
      }, PAUSA_CARTEL_EVENTO_MS);
    }, ESCENA_EVENTO_MS);
    return;
  }

  timeoutAnim = setTimeout(() => {
    if (estado.fase !== "animando") return;
    estado.fase = "resultado";
    renderResultadoPenal();
  }, 1550);
}

function centroDeZona(zona, refEl) {
  const boton = document.querySelector(`#arco .zona[data-zona="${zona}"]`);
  if (!boton || !refEl) return null;
  const r = boton.getBoundingClientRect();
  const ref = refEl.getBoundingClientRect();
  return {
    x: r.left + r.width / 2 - ref.left,
    y: r.top + r.height / 2 - ref.top,
  };
}

function animarPenal(pen) {
  const escena = $("#escena-penal");
  const arco = $("#arco");
  const arquero = $("#arquero");
  const pelota = $("#pelota");
  const pateador = $("#pateador");
  if (!escena || !arco || !arquero || !pelota) return;

  const za = pen.zonaArquero;
  const zp = pen.zonaPateador;
  const evento = pen.evento;
  const tipoEvento = evento?.tipo || null;
  const esFatal = Boolean(evento?.fatal);
  const esGol = pen.resultado === "gol";
  const esResbalon = tipoEvento === "resbalon";
  const arqueroDistraido = tipoEvento === "distraido";
  const esPolicia = tipoEvento === "policia";
  const esAlien = tipoEvento === "alien";

  escena.classList.add("en-vuelo");

  // La policía entra a la cancha, agarra al pateador y se lo lleva caminando.
  if (esPolicia) {
    if (pateador) pateador.classList.add("arrestado");
    escena.insertAdjacentHTML("beforeend", `
      <div class="arresto-comitiva" aria-hidden="true">
        <div class="poli poli-izq">${svgPolicia()}</div>
        <div class="poli poli-der">${svgPolicia()}</div>
      </div>`);
    sonarSirena(0.35);
    return;
  }

  // Una nave alienígena aparece y se lleva al pateador o al arquero.
  if (esAlien) {
    escena.classList.add(evento.victima === "arquero" ? "alien-arquero" : "alien-pateador");
    escena.insertAdjacentHTML("beforeend", `
      <div class="alien-escena" aria-hidden="true">
        <div class="nave-alien"><div class="nave-cuerpo">${svgNaveAlien()}</div></div>
        <div class="rayo-alien"></div>
      </div>`);
    sonarAlien();
    return;
  }

  if (pateador) {
    if (esFatal) {
      pateador.classList.add("caido");
      sonarCaida();
    } else if (esResbalon) {
      pateador.classList.add("resbalando");
      sonarCaida();
    } else {
      pateador.classList.add("pateando");
    }
  }

  // Lesión o muerte del pateador: no hay tiro ni atajada; el pateador cae y
  // la escena se queda así hasta que salga el cartel (lo maneja resolver).
  if (esFatal) return;

  const giro = za[0] === "I" ? -58 : za[0] === "D" ? 58 : 0;
  const escalaArquero = esGol ? 1.02 : 1.08;
  const arqueroQuieto = arqueroDistraido || esResbalon;

  // Un solo lote de lecturas antes de tocar estilos: desde acá todo se anima
  // con transform (lo maneja el compositor), nunca con left/top (reflow).
  const destinoArquero = arqueroQuieto ? null : centroDeZona(za, arco);
  const rArco = arco.getBoundingClientRect();
  const rArquero = arquero.getBoundingClientRect();
  const rEscena = escena.getBoundingClientRect();
  const rPelota = pelota.getBoundingClientRect();

  // Si se resbala, la pelota se va afuera: por arriba si iba al centro o al
  // costado del arco si iba a los palos.
  let destinoPelota;
  if (esResbalon) {
    const desvio = zp[0] === "C"
      ? { x: 0.5, y: -0.42 }
      : { x: zp[0] === "I" ? -0.12 : 1.12, y: 0.18 };
    destinoPelota = {
      x: rArco.left + rArco.width * desvio.x - rEscena.left,
      y: rArco.top + rArco.height * desvio.y - rEscena.top,
    };
  } else {
    destinoPelota = centroDeZona(zp, escena);
  }

  const inicioArquero = {
    x: rArquero.left + rArquero.width / 2 - rArco.left,
    y: rArquero.top + rArquero.height / 2 - rArco.top,
  };
  const inicioPelota = {
    x: rPelota.left + rPelota.width / 2 - rEscena.left,
    y: rPelota.top + rPelota.height / 2 - rEscena.top,
  };
  const dArquero = destinoArquero
    ? { x: destinoArquero.x - inicioArquero.x, y: destinoArquero.y - inicioArquero.y }
    : { x: 0, y: 0 };
  const dPelota = destinoPelota
    ? { x: destinoPelota.x - inicioPelota.x, y: destinoPelota.y - inicioPelota.y }
    : { x: 0, y: 0 };
  const movArquero = `translate(calc(-50% + ${dArquero.x.toFixed(1)}px), calc(-50% + ${dArquero.y.toFixed(1)}px))`;
  const movPelota = `translate(calc(-50% + ${dPelota.x.toFixed(1)}px), calc(-50% + ${dPelota.y.toFixed(1)}px))`;

  setTimeout(() => {
    if (!document.body.contains(arquero)) return;
    if (arqueroQuieto) {
      if (arqueroDistraido) arquero.classList.add("distraido");
      return;
    }
    arquero.classList.add("se-tira");
    arquero.style.transform = `${movArquero} rotate(${giro}deg) scale(${escalaArquero})`;
  }, 90);

  setTimeout(() => {
    if (!document.body.contains(pelota)) return;
    if (!esResbalon) sonarPatada();
    pelota.style.transform = esResbalon
      ? `${movPelota} scale(0.62) rotate(720deg)`
      : esGol
        ? `${movPelota} scale(0.52) rotate(720deg)`
        : `${movPelota} scale(0.58) rotate(540deg)`;
  }, 170);

  setTimeout(() => {
    if (!document.body.contains(escena)) return;
    if (esResbalon) return; // la pelota se fue afuera: no hubo gol ni atajada
    if (esGol) sonarGol();
    else sonarAtajada();
    escena.classList.add(esGol ? "es-gol" : "es-atajada");
    if (!esGol) pelota.classList.add("desviada");
  }, 730);
}

function renderResultadoPenal() {
  const pen = estado.penalti;
  if (!pen) return;
  modoInmersivo(false);
  setCabecera(true);
  actualizarMarcador();
  const jugadorPatea = pen.pateador === "jugador";
  const esGol = pen.resultado === "gol";
  const evento = pen.evento || null;
  const esResbalon = evento?.tipo === "resbalon";
  const arqueroDistraido = evento?.tipo === "distraido";
  const nombreP = jugadorPatea ? cfgJugador().nombre : cfgBot().nombre;
  const nombreA = jugadorPatea ? cfgBot().nombre : cfgJugador().nombre;

  const grande = esResbalon
    ? "¡SE RESBALÓ! 💦"
    : esGol
      ? (jugadorPatea ? "¡GOL TUYO! ⚽" : "¡GOL DEL BOT! 😬")
      : (jugadorPatea ? "¡ATAJÓ EL BOT! 🧤" : "¡ATAJASTE VOS! 🧤");

  const gano = estado.goles.jugador >= GOLES_PARA_GANAR || estado.goles.bot >= GOLES_PARA_GANAR;
  const centroContraCentro =
    !esGol && !esResbalon && pen.zonaPateador[0] === "C" && pen.zonaArquero[0] === "C";

  let detalle;
  if (esResbalon) {
    detalle = `${evento.aviso}<br>El tiro se fue afuera: no fue gol.`;
  } else if (arqueroDistraido) {
    detalle = `${evento.aviso}<br>Pateador: <strong>${escapar(nombreP)}</strong> → ${nombreZona(pen.zonaPateador)}`;
  } else {
    detalle = `Pateador: <strong>${escapar(nombreP)}</strong> → ${nombreZona(pen.zonaPateador)}<br>
        Arquero: <strong>${escapar(nombreA)}</strong> → ${nombreZona(pen.zonaArquero)}
        ${centroContraCentro ? "<br><em>(centro contra centro: 50% de atajada)</em>" : ""}`;
  }

  pantalla.innerHTML = `
    <div class="tarjeta resultado-penal">
      <div class="grande ${esGol ? "gol" : "atajada"}">${grande}</div>
      <p class="detalle">
        ${detalle}
      </p>
      <div class="detalle">Marcador: <strong>${escapar(cfgJugador().nombre)} ${estado.goles.jugador} — ${estado.goles.bot} ${escapar(cfgBot().nombre)}</strong></div>
      <button class="btn" id="btn-continuar">${gano ? "VER RESULTADO" : "SIGUIENTE RONDA"}</button>
    </div>`;

  $("#btn-continuar").addEventListener("click", () => {
    if (gano) {
      mostrarFin(estado.goles.jugador > estado.goles.bot ? "jugador" : "bot");
    } else {
      mostrarElegir(esGol ? "" : "Se erró el penal: vuelvan a elegir palabra.");
    }
  });
}

function htmlFestejo(cfg, esBot) {
  const festejando = () => svgPersonaje(cfg, { esBot, festeja: true });
  return `
    <div class="festejo-escena" id="festejo-escena" aria-hidden="true">
      ${svgFondoFestejo()}
      <div class="festejo-jugador fj-1">${festejando()}</div>
      <div class="festejo-jugador fj-2">${festejando()}</div>
      <div class="festejo-jugador fj-3">${festejando()}</div>
      <div class="festejo-jugador fj-4">${festejando()}</div>
      <div class="festejo-goleador">${svgPersonajeEspalda(cfg, { esBot, dorsal: "10", festeja: true })}</div>
    </div>`;
}

/* ===================== Fin ===================== */

function mostrarFin(resultado, mensaje = "", opciones = {}) {
  const { sinFestejo = false, titulo: tituloPersonalizado = "" } = opciones;
  detenerTick();
  limpiarAnim();
  // El goleador del tercer gol es el pateador del último penal: sale a
  // festejar al córner con sus compañeros de equipo. Si la partida termina
  // por un evento (lesión o muerte) no hay festejo.
  const goleador = estado.penalti?.pateador || resultado;
  const hayFestejo = !sinFestejo && (resultado === "jugador" || resultado === "bot");
  const cfgFestejo = goleador === "jugador" ? cfgJugador() : cfgBot();
  const esBotFestejo = goleador === "bot";
  modoInmersivo(false);
  estado.fase = "fin";
  estado.ronda = null;
  estado.penalti = null;
  setCabecera(true);
  actualizarMarcador();

  const nJ = escapar(cfgJugador().nombre);
  const nB = escapar(cfgBot().nombre);
  const titulo = tituloPersonalizado || (
    resultado === "jugador" ? "🏆 ¡GANASTE!" :
    resultado === "bot" ? `😞 GANÓ ${escapar(cfgBot().nombre.toUpperCase())}` :
    "🤝 EMPATE"
  );

  const texto = mensaje || (
    resultado === "jugador"
      ? `Anotaste ${GOLES_PARA_GANAR} goles antes que ${nB}.`
      : `${nB} anotó ${GOLES_PARA_GANAR} goles antes que vos.`
  );

  pantalla.innerHTML = `
    <div class="tarjeta fin centrado${hayFestejo ? " con-festejo" : ""}">
      ${hayFestejo ? htmlFestejo(cfgFestejo, esBotFestejo) : ""}
      <div class="grande">${titulo}</div>
      <p class="detalle">${texto}<br>Marcador final: <strong>${nJ} ${estado.goles.jugador} — ${estado.goles.bot} ${nB}</strong></p>
      <button class="btn" id="btn-nueva">NUEVA PARTIDA</button>
    </div>`;

  if (hayFestejo) {
    const escena = $("#festejo-escena");
    if (escena) {
      // El ancho real define cuánto corre el goleador hacia el banderín.
      escena.style.setProperty("--ancho-escena", `${escena.clientWidth}px`);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (document.body.contains(escena)) escena.classList.add("en-marcha");
        });
      });
    }
  }

  $("#btn-nueva").addEventListener("click", mostrarSetup);

  if (resultado === "jugador") sonarVictoria();
  else if (resultado === "bot") sonarDerrota();
  else sonarEmpate();
}

/* ===================== Arranque ===================== */

iniciarSonido($("#btn-sonido"));
mostrarInicio();


