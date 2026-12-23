// Personajes (SVG), escenarios y saneamiento de datos del jugador.

export function escapar(texto) {
  return String(texto ?? "").replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

export function colorSeguro(valor, fallback = "#2d9cdb") {
  return /^#[0-9a-fA-F]{6}$/.test(String(valor)) ? String(valor) : fallback;
}

export function nombreSeguro(valor, fallback) {
  const t = String(valor ?? "").trim().slice(0, 12);
  return t || fallback;
}

function colorContraste(hex) {
  const c = colorSeguro(hex, "#2d9cdb").slice(1);
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? "#10241d" : "#ffffff";
}

const poligono = (cx, cy, radio, lados, rot = -90) =>
  Array.from({ length: lados }, (_, i) => {
    const a = ((rot + (i * 360) / lados) * Math.PI) / 180;
    return `${(cx + radio * Math.cos(a)).toFixed(1)},${(cy + radio * Math.sin(a)).toFixed(1)}`;
  }).join(" ");

const estrella = (cx, cy, r1, r2, puntas, rot = -90) =>
  Array.from({ length: puntas * 2 }, (_, i) => {
    const a = ((rot + (i * 180) / puntas) * Math.PI) / 180;
    const r = i % 2 === 0 ? r1 : r2;
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(" ");

// Cada guante tiene dos estados: cerrado (manopla) y abierto (dedos separados).
// CSS pasa de uno a otro cuando el arquero se lanza (`arquero.se-tira`).
const guanteCerradoYAbierto = `
      <g class="guante guante-cerrado">
        <rect x="-7" y="8" width="14" height="10" rx="3" fill="#f7fbf9" stroke="#22312a" stroke-width="1.6"/>
        <rect x="-10" y="-14" width="20" height="23" rx="8" fill="#ffd166" stroke="#22312a" stroke-width="2"/>
        <circle cx="10" cy="-1" r="4.6" fill="#ffd166" stroke="#22312a" stroke-width="1.8"/>
        <path d="M-5 -7 h10 M-5 -2 h10 M-4 3 h9" fill="none" stroke="rgba(34,49,42,.5)" stroke-width="1.4" stroke-linecap="round"/>
      </g>
      <g class="guante guante-abierto">
        <g fill="#ffd166" stroke="#22312a" stroke-width="1.8" stroke-linejoin="round">
          <rect class="dedo d1" x="-9.6" y="-25" width="4.4" height="17" rx="2.2"/>
          <rect class="dedo d2" x="-4.9" y="-27" width="4.6" height="19" rx="2.3"/>
          <rect class="dedo d3" x="0.1" y="-26" width="4.6" height="18" rx="2.3"/>
          <rect class="dedo d4" x="5.0" y="-23.5" width="4.2" height="16" rx="2.1"/>
          <rect class="pulgar" x="7.5" y="-4.6" width="9.5" height="4.8" rx="2.4" transform="rotate(22 7.5 -2.2)"/>
        </g>
        <rect x="-10" y="-10" width="20" height="19" rx="8" fill="#ffd166" stroke="#22312a" stroke-width="2"/>
        <rect x="-7" y="8" width="14" height="10" rx="3" fill="#f7fbf9" stroke="#22312a" stroke-width="1.6"/>
        <path d="M-5 -3 h10 M-4 3 h9" fill="none" stroke="rgba(34,49,42,.45)" stroke-width="1.4" stroke-linecap="round"/>
      </g>`;

function svgGuantesArquero() {
  return `
    <!-- guantes de arquero: manoplas acolchadas que se abren al lanzarse -->
    <g transform="translate(13 71)"><g class="guante-estirada guante-izq">${guanteCerradoYAbierto}</g></g>
    <g transform="translate(107 71)"><g class="guante-estirada guante-der"><g transform="scale(-1 1)">${guanteCerradoYAbierto}</g></g></g>`;
}

/**
 * Devuelve un SVG de un futbolista de frente con la camiseta y medias del
 * color principal, y mangas cortas, pantalón y botas del color secundario.
 * Si esBot = true le agrega una antenita. Si arquero = true, guantes.
 */
export function svgPersonaje(cfg, { esBot = false, arquero = false, festeja = false } = {}) {
  const c1 = colorSeguro(cfg?.primario, "#2d9cdb");
  const c2 = colorSeguro(cfg?.secundario, "#f2f2f2");
  return `<svg class="pj-svg" viewBox="0 0 120 176" aria-hidden="true" style="--c1:${c1};--c2:${c2}">
    <ellipse cx="60" cy="166" rx="36" ry="6" fill="rgba(0,0,0,.25)"/>
    <!-- piernas -->
    <rect x="44" y="110" width="12" height="38" rx="6" fill="#e6b38c"/>
    <rect x="64" y="110" width="12" height="38" rx="6" fill="#e6b38c"/>
    <!-- medias: color principal -->
    <rect x="44" y="128" width="12" height="22" rx="5" fill="var(--c1)"/>
    <rect x="64" y="128" width="12" height="22" rx="5" fill="var(--c1)"/>
    <!-- botas: color secundario -->
    <rect x="37" y="147" width="21" height="11" rx="5.5" fill="var(--c2)" stroke="rgba(0,0,0,.25)" stroke-width="1"/>
    <rect x="62" y="147" width="21" height="11" rx="5.5" fill="var(--c2)" stroke="rgba(0,0,0,.25)" stroke-width="1"/>
    <!-- pantalón: color secundario -->
    <rect x="34" y="84" width="52" height="18" rx="5" fill="var(--c2)" stroke="rgba(0,0,0,.2)" stroke-width="1.5"/>
    <rect x="36" y="94" width="22" height="19" rx="5" fill="var(--c2)" stroke="rgba(0,0,0,.2)" stroke-width="1.5"/>
    <rect x="62" y="94" width="22" height="19" rx="5" fill="var(--c2)" stroke="rgba(0,0,0,.2)" stroke-width="1.5"/>
    <!-- brazos -->
    ${arquero ? `
    <!-- brazos de arquero: se estiran al lanzarse (los anima el CSS) -->
    <path class="brazo brazo-izq" d="M35 63 H8" fill="none" stroke="#e6b38c" stroke-width="10" stroke-linecap="round"/>
    <path class="brazo brazo-der" d="M85 63 H112" fill="none" stroke="#e6b38c" stroke-width="10" stroke-linecap="round"/>` : festeja ? `
    <!-- brazos levantados festejando -->
    <path d="M36 64 L19 38" fill="none" stroke="#e6b38c" stroke-width="10" stroke-linecap="round"/>
    <path d="M84 64 L101 38" fill="none" stroke="#e6b38c" stroke-width="10" stroke-linecap="round"/>
    <circle cx="18" cy="35" r="6" fill="#f1c7a3"/>
    <circle cx="102" cy="35" r="6" fill="#f1c7a3"/>` : `
    <rect x="22" y="60" width="10" height="32" rx="5" fill="#e6b38c" transform="rotate(14 27 60)"/>
    <rect x="88" y="60" width="10" height="32" rx="5" fill="#e6b38c" transform="rotate(-14 93 60)"/>`}
    <!-- camiseta: color principal -->
    <path d="M39 48 Q60 41 81 48 L84 88 Q60 94 36 88 Z" fill="var(--c1)" stroke="rgba(0,0,0,.18)" stroke-width="2"/>
    <!-- mangas cortas: color secundario -->
    <path d="M39 48 L25 56 Q21 61 25 67 L39 73 Z" fill="var(--c2)" stroke="rgba(0,0,0,.15)" stroke-width="1"/>
    <path d="M81 48 L95 56 Q99 61 95 67 L81 73 Z" fill="var(--c2)" stroke="rgba(0,0,0,.15)" stroke-width="1"/>
    ${arquero ? svgGuantesArquero() : ""}
    <!-- cuello y cabeza -->
    <rect x="54" y="38" width="12" height="10" rx="3" fill="#d9a57f"/>
    <circle cx="60" cy="27" r="19" fill="#f1c7a3"/>
    <path d="M41 25 Q42 8 60 8 Q78 8 79 25 Q69 17 60 17 Q51 17 41 25 Z" fill="#3b2a20"/>
    ${festeja ? `
    <!-- ojos cerrados de alegría y boca abierta -->
    <path d="M50 29 Q53 25.5 56 29 M64 29 Q67 25.5 70 29" fill="none" stroke="#2b1d16" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M53 35 Q60 44 67 35 Z" fill="#8c4a3c"/>
    <path d="M56 38 Q60 41 64 38" fill="none" stroke="#f1c7a3" stroke-width="1.4" stroke-linecap="round" opacity=".6"/>` : `
    <circle cx="53" cy="29" r="2.2" fill="#2b1d16"/>
    <circle cx="67" cy="29" r="2.2" fill="#2b1d16"/>
    <path d="M55 37 Q60 41 65 37" fill="none" stroke="#8c4a3c" stroke-width="2" stroke-linecap="round"/>`}
    ${esBot ? '<line x1="60" y1="10" x2="60" y2="4" stroke="#9bd7c4" stroke-width="2.5"/><circle cx="60" cy="3" r="3" fill="#ffd166"/>' : ""}
  </svg>`;
}

/**
 * El mismo futbolista pero visto de espaldas, mirando hacia el arco.
 * Se usa para el pateador en la escena del penal y para el festejo del gol.
 */
export function svgPersonajeEspalda(cfg, { esBot = false, dorsal = "10", festeja = false } = {}) {
  const c1 = colorSeguro(cfg?.primario, "#2d9cdb");
  const c2 = colorSeguro(cfg?.secundario, "#f2f2f2");
  const num = colorContraste(c1);
  return `<svg class="pj-svg pj-espalda" viewBox="0 0 120 176" aria-hidden="true" style="--c1:${c1};--c2:${c2}">
    <ellipse cx="60" cy="166" rx="36" ry="6" fill="rgba(0,0,0,.25)"/>
    <!-- piernas -->
    <rect x="44" y="110" width="12" height="38" rx="6" fill="#e6b38c"/>
    <rect x="64" y="110" width="12" height="38" rx="6" fill="#e6b38c"/>
    <!-- medias: color principal -->
    <rect x="44" y="128" width="12" height="22" rx="5" fill="var(--c1)"/>
    <rect x="64" y="128" width="12" height="22" rx="5" fill="var(--c1)"/>
    <!-- botas: color secundario vistas de atrás -->
    <rect x="37" y="145" width="21" height="13" rx="6" fill="var(--c2)" stroke="rgba(0,0,0,.25)" stroke-width="1"/>
    <rect x="62" y="145" width="21" height="13" rx="6" fill="var(--c2)" stroke="rgba(0,0,0,.25)" stroke-width="1"/>
    <!-- pantalón: color secundario -->
    <rect x="34" y="84" width="52" height="18" rx="5" fill="var(--c2)" stroke="rgba(0,0,0,.2)" stroke-width="1.5"/>
    <rect x="36" y="94" width="22" height="19" rx="5" fill="var(--c2)" stroke="rgba(0,0,0,.2)" stroke-width="1.5"/>
    <rect x="62" y="94" width="22" height="19" rx="5" fill="var(--c2)" stroke="rgba(0,0,0,.2)" stroke-width="1.5"/>
    <path d="M40 89 h16 M64 89 h16" stroke="rgba(0,0,0,.18)" stroke-width="1.5" stroke-linecap="round"/>
    <!-- brazos -->
    ${festeja ? `
    <path d="M36 64 L19 38" fill="none" stroke="#e6b38c" stroke-width="10" stroke-linecap="round"/>
    <path d="M84 64 L101 38" fill="none" stroke="#e6b38c" stroke-width="10" stroke-linecap="round"/>
    <circle cx="18" cy="35" r="6" fill="#f1c7a3"/>
    <circle cx="102" cy="35" r="6" fill="#f1c7a3"/>` : `
    <rect x="22" y="60" width="10" height="32" rx="5" fill="#e6b38c" transform="rotate(14 27 60)"/>
    <rect x="88" y="60" width="10" height="32" rx="5" fill="#e6b38c" transform="rotate(-14 93 60)"/>`}
    <!-- camiseta de espaldas: color principal -->
    <path d="M39 48 Q60 41 81 48 L84 88 Q60 94 36 88 Z" fill="var(--c1)" stroke="rgba(0,0,0,.18)" stroke-width="2"/>
    <!-- mangas cortas: color secundario -->
    <path d="M39 48 L25 56 Q21 61 25 67 L39 73 Z" fill="var(--c2)" stroke="rgba(0,0,0,.15)" stroke-width="1"/>
    <path d="M81 48 L95 56 Q99 61 95 67 L81 73 Z" fill="var(--c2)" stroke="rgba(0,0,0,.15)" stroke-width="1"/>
    <!-- cuello de la camiseta -->
    <path d="M50 48 Q60 54 70 48" fill="none" stroke="rgba(0,0,0,.28)" stroke-width="2" stroke-linecap="round"/>
    <!-- dorsal -->
    <text x="60" y="78" text-anchor="middle" font-family="system-ui, sans-serif" font-size="24" font-weight="900" fill="${num}" opacity=".88">${dorsal}</text>
    <!-- nuca y cabeza de espaldas -->
    <rect x="54" y="38" width="12" height="10" rx="3" fill="#d9a57f"/>
    <circle cx="41.5" cy="29" r="3" fill="#e6b38c"/>
    <circle cx="78.5" cy="29" r="3" fill="#e6b38c"/>
    <circle cx="60" cy="27" r="19" fill="#3b2a20"/>
    <path d="M44 21 Q52 9 64 11 Q54 15 49 26 Z" fill="rgba(255,255,255,.1)"/>
    <path d="M48 37 Q60 44 72 37" fill="none" stroke="rgba(0,0,0,.28)" stroke-width="1.5" stroke-linecap="round"/>
    ${esBot ? '<line x1="60" y1="9" x2="60" y2="3" stroke="#9bd7c4" stroke-width="2.5"/><circle cx="60" cy="2" r="3" fill="#ffd166"/>' : ""}
  </svg>`;
}

/* ===================== Árbitro y arco para la transición ===================== */

let seqSvg = 0;

export function svgArbitro() {
  const uid = `arb-${++seqSvg}`;
  return `<svg class="arbitro-svg" viewBox="0 0 250 230" aria-hidden="true">
    <defs>
      <clipPath id="${uid}-camisa">
        <path d="M84 64 Q110 50 136 64 L143 128 Q112 138 79 128 Z"/>
      </clipPath>
    </defs>
    <ellipse cx="108" cy="219" rx="66" ry="8" fill="rgba(0,0,0,.32)"/>
    <!-- piernas y medias -->
    <rect x="88" y="142" width="16" height="48" rx="8" fill="#e6b38c"/>
    <rect x="114" y="142" width="16" height="48" rx="8" fill="#e6b38c"/>
    <rect x="88" y="176" width="16" height="24" rx="6" fill="#17201d"/>
    <rect x="114" y="176" width="16" height="24" rx="6" fill="#17201d"/>
    <!-- botas -->
    <path d="M86 196 h20 q9 0 11 10 h-35 q0-10 4-10Z" fill="#0e1210"/>
    <path d="M112 196 h20 q9 0 11 10 h-35 q0-10 4-10Z" fill="#0e1210"/>
    <!-- pantalón -->
    <rect x="78" y="124" width="66" height="26" rx="8" fill="#141a17"/>
    <rect x="80" y="140" width="29" height="22" rx="7" fill="#141a17"/>
    <rect x="113" y="140" width="29" height="22" rx="7" fill="#141a17"/>
    <!-- brazo izquierdo -->
    <g transform="rotate(16 82 72)">
      <rect x="74" y="68" width="16" height="36" rx="8" fill="#f5f5f5" stroke="#111" stroke-width="2"/>
      <rect x="77" y="82" width="10" height="8" fill="#111"/>
      <rect x="76.5" y="101" width="11" height="29" rx="5.5" fill="#e6b38c"/>
      <circle cx="82" cy="134" r="8" fill="#e6b38c"/>
    </g>
    <!-- camisa a rayas -->
    <path d="M84 64 Q110 50 136 64 L143 128 Q112 138 79 128 Z" fill="#f5f5f5"/>
    <g clip-path="url(#${uid}-camisa)" fill="#181818">
      <rect x="76" y="48" width="9" height="98" transform="skewX(-4)"/>
      <rect x="95" y="48" width="9" height="98" transform="skewX(-4)"/>
      <rect x="114" y="48" width="9" height="98" transform="skewX(-4)"/>
      <rect x="133" y="48" width="9" height="98" transform="skewX(-4)"/>
    </g>
    <path d="M84 64 Q110 50 136 64 L143 128 Q112 138 79 128 Z" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="2"/>
    <!-- cuello, cabeza y pelo -->
    <rect x="99" y="47" width="22" height="18" rx="7" fill="#d9a57f"/>
    <circle cx="110" cy="36" r="22" fill="#f1c7a3"/>
    <path d="M88 33 Q89 10 110 10 Q131 10 132 33 Q122 23 110 23 Q98 23 88 33 Z" fill="#2b1d16"/>
    <path d="M97 31 q4-2 8 0 M115 31 q4-2 8 0" fill="none" stroke="#2b1d16" stroke-width="2" stroke-linecap="round"/>
    <circle cx="102" cy="37" r="2.4" fill="#1b1410"/>
    <circle cx="118" cy="37" r="2.4" fill="#1b1410"/>
    <!-- cordón y silbato -->
    <path d="M97 60 L108 48 M123 60 L115 49" fill="none" stroke="#111" stroke-width="2"/>
    <g class="silbato">
      <rect x="103" y="43" width="16" height="7" rx="3.5" fill="#ffd166" stroke="#3a2c05" stroke-width="1.6"/>
      <circle cx="119" cy="47" r="6" fill="#ffd166" stroke="#3a2c05" stroke-width="1.6"/>
      <circle cx="120" cy="47" r="1.8" fill="#3a2c05"/>
    </g>
    <!-- ondas de sonido -->
    <g class="silbido" fill="none" stroke="#f2fff9" stroke-width="3" stroke-linecap="round">
      <path d="M131 39 q7 8 0 16"/>
      <path d="M140 33 q12 14 0 28"/>
      <path d="M149 27 q17 20 0 40"/>
    </g>
    <!-- brazo que señala el arco -->
    <g class="brazo-senal">
      <g transform="rotate(-75 138 70)">
        <rect x="129" y="64" width="18" height="40" rx="9" fill="#f5f5f5" stroke="#111" stroke-width="2"/>
        <rect x="132" y="76" width="12" height="8" fill="#111"/>
        <rect x="132" y="102" width="12" height="30" rx="6" fill="#e6b38c"/>
        <circle cx="138" cy="138" r="9" fill="#e6b38c"/>
        <path d="M147 134 l10 4 l-10 5 Z" fill="#e6b38c"/>
      </g>
    </g>
  </svg>`;
}

/** Policía de uniforme azul: aparece en el evento del pedido de captura. */
export function svgPolicia() {
  return `<svg class="pj-svg poli-svg" viewBox="0 0 120 176" aria-hidden="true">
    <ellipse cx="60" cy="166" rx="36" ry="6" fill="rgba(0,0,0,.25)"/>
    <!-- piernas y botas -->
    <rect x="44" y="110" width="12" height="38" rx="6" fill="#1b2f52"/>
    <rect x="64" y="110" width="12" height="38" rx="6" fill="#1b2f52"/>
    <rect x="44" y="136" width="12" height="16" rx="5" fill="#162542"/>
    <rect x="64" y="136" width="12" height="16" rx="5" fill="#162542"/>
    <rect x="37" y="147" width="21" height="11" rx="5.5" fill="#0d1117"/>
    <rect x="62" y="147" width="21" height="11" rx="5.5" fill="#0d1117"/>
    <!-- pantalón azul oscuro -->
    <rect x="34" y="88" width="52" height="16" rx="5" fill="#1b2f52" stroke="rgba(0,0,0,.3)" stroke-width="1.5"/>
    <rect x="36" y="94" width="22" height="20" rx="5" fill="#1b2f52" stroke="rgba(0,0,0,.3)" stroke-width="1.5"/>
    <rect x="62" y="94" width="22" height="20" rx="5" fill="#1b2f52" stroke="rgba(0,0,0,.3)" stroke-width="1.5"/>
    <!-- cinturón -->
    <rect x="34" y="84" width="52" height="6" rx="2" fill="#11161f"/>
    <rect x="55" y="83.5" width="10" height="7" rx="1.5" fill="#ffd166"/>
    <!-- brazo izquierdo caído -->
    <rect x="22" y="60" width="10" height="32" rx="5" fill="#2c5aa0" transform="rotate(12 27 60)"/>
    <circle cx="21" cy="91" r="5.5" fill="#e6b38c"/>
    <!-- brazo derecho extendido para llevar al detenido -->
    <path d="M84 62 L107 71" fill="none" stroke="#2c5aa0" stroke-width="11" stroke-linecap="round"/>
    <circle cx="110" cy="72" r="6" fill="#e6b38c"/>
    <!-- camisa y chaleco reflectante -->
    <path d="M39 48 Q60 41 81 48 L84 88 Q60 94 36 88 Z" fill="#2c5aa0" stroke="rgba(0,0,0,.28)" stroke-width="2"/>
    <path d="M43 53 Q60 48 77 53 L79 62 Q60 57 41 62 Z" fill="#d7e6ff" opacity=".75"/>
    <path d="M60 48 V86" stroke="#162542" stroke-width="2.5"/>
    <circle cx="53" cy="68" r="4" fill="#ffd166" stroke="#3a2c05" stroke-width="1.2"/>
    <!-- cuello, cabeza y bigote -->
    <rect x="54" y="38" width="12" height="10" rx="3" fill="#d9a57f"/>
    <circle cx="60" cy="27" r="19" fill="#f1c7a3"/>
    <path d="M42 25 Q43 12 55 12 Q47 18 45 27 Z" fill="#3b2a20"/>
    <circle cx="53" cy="29" r="2.2" fill="#2b1d16"/>
    <circle cx="67" cy="29" r="2.2" fill="#2b1d16"/>
    <path d="M52 37 Q60 35 68 37 Q60 42 52 37 Z" fill="#3b2a20" opacity=".85"/>
    <!-- gorra de policía -->
    <path d="M39 20 Q40 3 60 3 Q80 3 81 20 L86 24 Q60 31 34 24 Z" fill="#16284a" stroke="rgba(0,0,0,.3)" stroke-width="1.5"/>
    <path d="M34 24 Q60 31 86 24 L83 28 Q60 35 37 28 Z" fill="#0c1628"/>
    <circle cx="60" cy="15" r="4.2" fill="#ffd166" stroke="#3a2c05" stroke-width="1.2"/>
  </svg>`;
}

/** Nave alienígena chica con cúpula y luces. */
export function svgNaveAlien() {
  return `<svg class="nave-svg" viewBox="0 0 160 100" aria-hidden="true">
    <defs>
      <radialGradient id="nave-luz" cx="50%" cy="35%" r="65%">
        <stop offset="0%" stop-color="#d8fff2"/>
        <stop offset="55%" stop-color="#65e6c0"/>
        <stop offset="100%" stop-color="#1d7d68"/>
      </radialGradient>
    </defs>
    <ellipse cx="80" cy="94" rx="44" ry="5" fill="rgba(120,255,200,.2)"/>
    <!-- cúpula -->
    <path d="M52 40 Q56 8 80 8 Q104 8 108 40 Z" fill="url(#nave-luz)" stroke="#183d36" stroke-width="3"/>
    <path d="M64 30 Q68 16 78 14" fill="none" stroke="rgba(255,255,255,.7)" stroke-width="3" stroke-linecap="round"/>
    <!-- cuerpo y luces -->
    <ellipse cx="80" cy="48" rx="64" ry="21" fill="#9fb8c9" stroke="#172a36" stroke-width="4"/>
    <path d="M22 42 Q80 30 138 42 Q80 52 22 42 Z" fill="#c9dbe6" opacity=".65"/>
    <ellipse cx="80" cy="56" rx="44" ry="10" fill="#3f6477" opacity=".8"/>
    <circle cx="34" cy="49" r="5" fill="#ffd166"/>
    <circle cx="58" cy="54" r="5" fill="#7bf7d4"/>
    <circle cx="102" cy="54" r="5" fill="#7bf7d4"/>
    <circle cx="126" cy="49" r="5" fill="#ffd166"/>
    <circle cx="80" cy="58" r="6" fill="#9bc8ff"/>
  </svg>`;
}

export function svgArcoMini() {
  const redes = Array.from({ length: 7 }, (_, i) => `<line x1="${20 + i * 18}" y1="20" x2="${32 + i * 18}" y2="100"/>`).join("")
    + Array.from({ length: 4 }, (_, i) => `<line x1="16" y1="${24 + i * 20}" x2="134" y2="${34 + i * 20}"/>`).join("");
  return `<svg class="arco-mini-svg" viewBox="0 0 150 112" aria-hidden="true">
    <ellipse cx="75" cy="106" rx="58" ry="5" fill="rgba(0,0,0,.3)"/>
    <g stroke="rgba(242,255,249,.32)" stroke-width="1.2">${redes}</g>
    <rect x="14" y="14" width="122" height="88" rx="2" fill="rgba(255,255,255,.04)" stroke="#f2fff9" stroke-width="7"/>
    <circle cx="108" cy="80" r="10" fill="#ffd166" stroke="#3a2c05" stroke-width="2"/>
    <path d="M104 76 l4 4 l4-4 M108 80 v6" fill="none" stroke="#3a2c05" stroke-width="1.8" stroke-linecap="round"/>
  </svg>`;
}

/* ===================== Tribuna llena de hinchas ===================== */

function pseudo(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

let tribunaCache = "";

// Plantillas de hinchas: se definen una vez en <defs> y se reutilizan con <use>.
// Así la tribuna tiene cientos de personas con muy pocos nodos, sin animaciones
// por persona (que es lo que trababa la escena en celulares).
const HINCHAS = [
  { c: "#e63946", p: "#f1c7a3", h: "#2b1d16" },
  { c: "#f4a261", p: "#e6b38c", h: "#3b2a20", e: "brazos" },
  { c: "#2a9d8f", p: "#c68b59", h: "#111111" },
  { c: "#e9c46a", p: "#f5d0b5", h: "#5a3825", e: "gorra", g: "#d6452f" },
  { c: "#4f86c6", p: "#f1c7a3", h: "#111111", e: "bufanda" },
  { c: "#8b5bd9", p: "#e6b38c", h: "#2b1d16" },
  { c: "#e4577a", p: "#c68b59", h: "#111111", e: "brazos" },
  { c: "#3bb0e8", p: "#f5d0b5", h: "#b08a5a" },
  { c: "#ffd166", p: "#8d5524", h: "#111111", e: "bufanda" },
  { c: "#f4f1e8", p: "#e6b38c", h: "#3b2a20" },
  { c: "#2fbf8f", p: "#f1c7a3", h: "#5a3825", e: "gorra", g: "#ffd166" },
  { c: "#b56576", p: "#c68b59", h: "#111111" },
  { c: "#d6452f", p: "#f5d0b5", h: "#777777", e: "brazos" },
  { c: "#1f6fb2", p: "#f1c7a3", h: "#111111" },
];

function cuerpoHincha({ c, p, h, e = "", g = "#ffd166" }) {
  return `${
    e === "brazos"
      ? `<path d="M-4.2 2.6 L-7.8 -2.8 M4.2 2.6 L7.8 -2.8" fill="none" stroke="${p}" stroke-width="2.3" stroke-linecap="round"/>`
      : ""
  }<path d="M-5 0 Q-5.2 -5.4 0 -5.4 Q5.2 -5.4 5 0 L4.5 4.4 Q0 5.8 -4.5 4.4 Z" fill="${c}"/><circle cx="0" cy="-4.1" r="3.5" fill="${p}"/>${
    e === "gorra"
      ? `<path d="M-3.6 -4.2 Q-3.2 -8.4 0 -8.4 Q3.2 -8.4 3.6 -4.2 Q0 -5.4 -3.6 -4.2 Z" fill="${g}"/>`
      : `<path d="M-3.5 -4.5 Q-2.6 -8.1 0.3 -7.7 Q3.1 -7.3 3.5 -4.5 Q1.6 -5.7 -0.2 -5.3 Q-1.9 -5.1 -3.5 -4.5 Z" fill="${h}"/>`
  }${
    e === "bufanda" ? `<rect x="-4" y="-1.6" width="8" height="1.8" rx=".9" fill="#f2fff9"/>` : ""
  }`;
}

/**
 * Tribuna con dos plateas repletas de hinchas chiquitos (vistos de lejos),
 * escaleras, banderas, pasamanos y valla publicitaria sin texto.
 * Se cachea el SVG y se dibuja con viewBox 420x290 a ancho completo para que
 * la gente mantenga una escala realista en cualquier pantalla.
 */
export function svgTribuna() {
  if (tribunaCache) return tribunaCache;

  const pasillos = [84, 336];
  const enPasillo = (x) => pasillos.some((p) => Math.abs(x - p) < 11);
  const defs = HINCHAS.map((t, i) => `<g id="lgh${i}">${cuerpoHincha(t)}</g>`).join("");
  let capas = "";
  let semilla = 0;

  const fila = (cfg) => {
    const offset = cfg.desfase ? cfg.paso / 2 : 0;
    for (let i = 0; i < cfg.n; i++) {
      semilla++;
      const x = -6 + offset + i * cfg.paso + (pseudo(semilla) - 0.5) * 2.4;
      if (enPasillo(x)) continue;
      const y = cfg.y + (pseudo(semilla + 5) - 0.5) * 1.6;
      const esc = cfg.escala * (0.94 + pseudo(semilla + 9) * 0.12);
      const t = Math.floor(pseudo(semilla + 11) * HINCHAS.length);
      const espejo = pseudo(semilla + 13) > 0.5 ? -1 : 1;
      capas += `<use href="#lgh${t}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(esc * espejo).toFixed(2)} ${esc.toFixed(2)})"/>`;
    }
  };

  const bandera = (x, y, escala, c1, c2, tilt = 0) =>
    `<g transform="translate(${x} ${y}) rotate(${tilt}) scale(${escala})">
      <line x1="0" y1="0" x2="0" y2="-26" stroke="#d7e2dd" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M0 -25 L22 -20 L0 -11 Z" fill="${c1}"/>
      <path d="M0 -18.5 L15 -16.5 L0 -11 Z" fill="${c2}" opacity=".85"/>
    </g>`;

  // Escaleras de los pasillos.
  const escaleras = pasillos.map((p) => {
    const peldaños = Array.from({ length: 30 }, (_, i) =>
      `<line x1="${p - 9}" y1="${(36 + i * 7.7).toFixed(1)}" x2="${p + 9}" y2="${(36 + i * 7.7).toFixed(1)}"/>`).join("");
    return `<g>
      <rect x="${p - 9.5}" y="26" width="19" height="238" fill="#08150f"/>
      <g stroke="rgba(255,255,255,.09)" stroke-width="1.2">${peldaños}</g>
      <line x1="${p - 9.5}" y1="26" x2="${p - 9.5}" y2="264" stroke="rgba(255,255,255,.16)" stroke-width="1.4"/>
      <line x1="${p + 9.5}" y1="26" x2="${p + 9.5}" y2="264" stroke="rgba(255,255,255,.16)" stroke-width="1.4"/>
    </g>`;
  }).join("");

  // Banderines colgados en el pasamanos entre plateas.
  const gallardetes = [22, 118, 204, 286, 374].map((x, i) => {
    const c1 = ["#e63946", "#ffd166", "#38d39f", "#6cc7ff", "#f2fff9"][i % 5];
    const c2 = ["#f2fff9", "#d6452f", "#1d3557", "#f2b705", "#d6452f"][i % 5];
    return `<g transform="translate(${x} 130)">
      <path d="M0 2 h26 l-4 6 l4 6 h-26 Z" fill="${c1}" opacity=".92"/>
      <path d="M0 6 h20 l-3 4 l3 4 h-20 Z" fill="${c2}" opacity=".85"/>
    </g>`;
  }).join("");

  // Valla publicitaria sin texto, al pie de la tribuna.
  const vallaColores = ["#0e7a5b", "#e8efe9", "#d6452f", "#f2b705", "#1b6b8f", "#e8efe9", "#7a5195", "#38d39f", "#e4577a", "#f2b705"];
  const valla = vallaColores.map((c, i) =>
    `<rect x="${i * 42}" y="267" width="42" height="23" fill="${c}" opacity="${i % 2 ? 0.82 : 0.7}"/>`).join("");
  const brillosValla = Array.from({ length: 10 }, (_, i) =>
    `<polygon points="${i * 42 + 8},267 ${i * 42 + 22},267 ${i * 42 + 12},290 ${i * 42 - 2},290"/>`).join("");

  // Platea alta (más lejos: gente más chica y más apretada).
  for (let i = 0; i < 7; i++) {
    fila({
      y: 34 + i * 13.4,
      n: 31,
      paso: 13.4,
      escala: 0.76 + i * 0.022,
      desfase: i % 2 === 1,
    });
  }
  const capasArriba = capas;
  capas = "";

  // Platea baja (más cerca: un poco más grande, pero siempre chica).
  for (let i = 0; i < 8; i++) {
    fila({
      y: 164 + i * 13.6,
      n: 27,
      paso: 15.3,
      escala: 0.94 + i * 0.027,
      desfase: i % 2 === 1,
    });
  }
  const capasAbajo = capas;

  const luces = Array.from({ length: 14 }, (_, i) =>
    `<circle cx="${18 + i * 30}" cy="10" r="1.5" fill="rgba(255,244,210,${(0.35 + pseudo(i + 70) * 0.5).toFixed(2)})"/>`).join("");

  tribunaCache = `<svg class="tribuna-svg" viewBox="0 0 420 290" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    <defs>
      <linearGradient id="tribuna-fondo" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#05120e"/>
        <stop offset=".45" stop-color="#0a2019"/>
        <stop offset="1" stop-color="#07160f"/>
      </linearGradient>
      <linearGradient id="tribuna-sombra" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#000" stop-opacity=".42"/>
        <stop offset=".26" stop-color="#000" stop-opacity="0"/>
        <stop offset=".8" stop-color="#000" stop-opacity="0"/>
        <stop offset="1" stop-color="#000" stop-opacity=".3"/>
      </linearGradient>
      ${defs}
    </defs>
    <rect width="420" height="290" fill="url(#tribuna-fondo)"/>
    <!-- techo y luces -->
    <rect x="0" y="0" width="420" height="20" fill="#030d0a"/>
    <rect x="0" y="18" width="420" height="3" fill="rgba(255,255,255,.08)"/>
    ${luces}
    <!-- platea alta -->
    <rect x="0" y="21" width="420" height="105" fill="rgba(255,255,255,.022)"/>
    ${escaleras}
    ${capasArriba}
    ${bandera(64, 100, 0.85, "#ffd166", "#e63946", -8)}
    ${bandera(248, 76, 0.82, "#6cc7ff", "#f2fff9", 6)}
    ${bandera(380, 108, 0.88, "#38d39f", "#1d3557", -5)}
    <!-- palco / pasamanos entre plateas -->
    <rect x="0" y="127" width="420" height="22" fill="#07140f"/>
    <rect x="0" y="126" width="420" height="2.2" fill="rgba(255,255,255,.16)"/>
    <rect x="0" y="147" width="420" height="2.2" fill="rgba(255,255,255,.12)"/>
    ${gallardetes}
    <!-- platea baja -->
    <rect x="0" y="150" width="420" height="114" fill="rgba(255,255,255,.03)"/>
    ${capasAbajo}
    ${bandera(150, 222, 1.02, "#e63946", "#f2fff9", 7)}
    ${bandera(296, 238, 1.06, "#ffd166", "#1d3557", -6)}
    <!-- valla publicitaria -->
    <rect x="0" y="264" width="420" height="3" fill="#dfe9e4" opacity=".8"/>
    ${valla}
    <g opacity=".14" fill="#fff">${brillosValla}</g>
    <rect x="0" y="286" width="420" height="4" fill="rgba(0,0,0,.45)"/>
    <rect width="420" height="290" fill="url(#tribuna-sombra)"/>
  </svg>`;
  return tribunaCache;
}

/* ===================== Arco, campo y pelota del penal ===================== */

let seqArco = 0;

/** Arco de fútbol visto de frente, con profundidad, postes, travesaño y red. */
export function svgArcoPenal() {
  const uid = `arco-${++seqArco}`;
  return `<svg class="arco-penal-svg" viewBox="0 0 400 200" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    <defs>
      <pattern id="${uid}-red" width="7.5" height="7.5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <path d="M0 0H7.5M0 0V7.5" fill="none" stroke="rgba(230,246,239,.62)" stroke-width=".9"/>
      </pattern>
      <linearGradient id="${uid}-fondo-red" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#02100b" stop-opacity=".12"/>
        <stop offset="1" stop-color="#02100b" stop-opacity=".36"/>
      </linearGradient>
    </defs>
    <!-- sombra de la base -->
    <ellipse cx="200" cy="170" rx="184" ry="6" fill="rgba(0,0,0,.3)"/>
    <!-- red: fondo, laterales, techo y piso -->
    <rect x="46" y="34" width="308" height="122" fill="url(#${uid}-red)" opacity=".78"/>
    <rect x="46" y="34" width="308" height="122" fill="url(#${uid}-fondo-red)" opacity=".6"/>
    <polygon points="24,20 46,34 46,156 24,166" fill="url(#${uid}-red)" opacity=".55"/>
    <polygon points="376,20 354,34 354,156 376,166" fill="url(#${uid}-red)" opacity=".55"/>
    <polygon points="24,20 376,20 354,34 46,34" fill="url(#${uid}-red)" opacity=".45"/>
    <polygon points="24,166 46,156 354,156 376,166" fill="url(#${uid}-red)" opacity=".42"/>
    <!-- soportes traseros -->
    <path d="M26 164 L46 155 M26 22 L46 34 M374 164 L354 155 M374 22 L354 34" fill="none" stroke="#c3d2cc" stroke-width="3" stroke-linecap="butt" opacity=".9"/>
    <path d="M46 156 V34 H354 V156" fill="none" stroke="#b4c4bd" stroke-width="3.2" stroke-linejoin="miter" stroke-linecap="butt" opacity=".95"/>
    <!-- base de los postes -->
    <rect x="19" y="164" width="22" height="6" fill="#dbe7e2"/>
    <rect x="359" y="164" width="22" height="6" fill="#dbe7e2"/>
    <!-- postes y travesaño: marco bien rectangular, esquinas rectas de 90° -->
    <path d="M30 166 V26 H370 V166" fill="none" stroke="#8ea69c" stroke-width="13.8" stroke-linejoin="miter" stroke-linecap="butt"/>
    <path d="M30 166 V26 H370 V166" fill="none" stroke="#f7fbf9" stroke-width="12" stroke-linejoin="miter" stroke-linecap="butt"/>
    <path d="M34.8 163 V30.8 H365.2" fill="none" stroke="rgba(120,148,138,.38)" stroke-width="1.6" stroke-linejoin="miter" stroke-linecap="butt"/>
    <!-- sombra del travesaño sobre la red -->
    <rect x="36" y="32" width="328" height="3.5" fill="rgba(0,0,0,.16)"/>
  </svg>`;
}

/** Césped en perspectiva, línea de gol, punto y semicírculo del penal. */
export function svgLineasCampo() {
  const uid = `campo-${++seqArco}`;
  return `<svg class="campo-svg" viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <pattern id="${uid}-pasto" width="80" height="100" patternUnits="userSpaceOnUse">
        <rect width="40" height="100" fill="rgba(255,255,255,.042)"/>
        <rect x="40" width="40" height="100" fill="rgba(0,0,0,.035)"/>
      </pattern>
      <linearGradient id="${uid}-luz" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#062117" stop-opacity=".55"/>
        <stop offset=".2" stop-color="#062117" stop-opacity="0"/>
        <stop offset=".72" stop-color="#000" stop-opacity="0"/>
        <stop offset="1" stop-color="#000" stop-opacity=".32"/>
      </linearGradient>
    </defs>
    <rect width="400" height="100" fill="url(#${uid}-pasto)"/>
    <rect width="400" height="100" fill="url(#${uid}-luz)"/>
    <line x1="0" y1="10.5" x2="400" y2="10.5" stroke="rgba(244,255,250,.55)" stroke-width="2" vector-effect="non-scaling-stroke"/>
    <path d="M -40 88 Q 200 110 440 88" fill="none" stroke="rgba(244,255,250,.3)" stroke-width="2" vector-effect="non-scaling-stroke"/>
    <ellipse cx="200" cy="78.4" rx="3.2" ry="1.2" fill="rgba(244,255,250,.75)"/>
  </svg>`;
}

/** Pelota clásica chica para la escena del penal. */
export function svgPelotaChica() {
  const uid = `pelota-${++seqArco}`;
  const centro = poligono(24, 24, 6.2, 5, -90);
  const parches = Array.from({ length: 5 }, (_, k) => {
    const a = ((-90 + k * 72) * Math.PI) / 180;
    const cx = 24 + Math.cos(a) * 17.6;
    const cy = 24 + Math.sin(a) * 17.6;
    return `<polygon points="${poligono(cx, cy, 6.4, 5, -90 + k * 72)}"/>`;
  }).join("");
  const costuras = Array.from({ length: 5 }, (_, k) => {
    const a1 = ((-54 + k * 72) * Math.PI) / 180;
    const a2 = ((-90 + k * 72) * Math.PI) / 180;
    return `<line x1="${(24 + Math.cos(a1) * 6.2).toFixed(1)}" y1="${(24 + Math.sin(a1) * 6.2).toFixed(1)}" x2="${(24 + Math.cos(a2) * 14.5).toFixed(1)}" y2="${(24 + Math.sin(a2) * 14.5).toFixed(1)}"/>`;
  }).join("");
  return `<svg class="pelota-svg" viewBox="0 0 48 48" aria-hidden="true">
    <defs>
      <clipPath id="${uid}-clip"><circle cx="24" cy="24" r="21"/></clipPath>
      <radialGradient id="${uid}-luz" cx="34%" cy="28%" r="78%">
        <stop offset="0" stop-color="#fff" stop-opacity=".85"/>
        <stop offset="45%" stop-color="#fff" stop-opacity="0"/>
        <stop offset="100%" stop-color="#000" stop-opacity=".32"/>
      </radialGradient>
    </defs>
    <circle cx="24" cy="24" r="21" fill="#f6f6f0" stroke="#1c241d" stroke-width="1.6"/>
    <g clip-path="url(#${uid}-clip)">
      <g fill="#1c241d">${parches}<polygon points="${centro}"/></g>
      <g fill="none" stroke="rgba(30,40,32,.75)" stroke-width="1.2" stroke-linecap="round">${costuras}</g>
      <circle cx="24" cy="24" r="21" fill="url(#${uid}-luz)"/>
    </g>
    <circle cx="24" cy="24" r="21" fill="none" stroke="rgba(0,0,0,.35)" stroke-width="1.4"/>
  </svg>`;
}

/** Esquina del campo con tribuna, césped y banderín para el festejo del gol. */
export function svgFondoFestejo() {
  const uid = `festejo-${++seqArco}`;
  const valla = ["#0e7a5b", "#e8efe9", "#d6452f", "#f2b705", "#1b6b8f", "#e8efe9", "#7a5195", "#38d39f", "#e4577a", "#f2b705"];
  return `<svg class="festejo-fondo-svg" viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="${uid}-fondo" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#03110c"/>
        <stop offset=".45" stop-color="#0a241b"/>
        <stop offset=".49" stop-color="#0d3a29"/>
        <stop offset="1" stop-color="#0d4a31"/>
      </linearGradient>
      <linearGradient id="${uid}-pasto" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#0a3a28"/>
        <stop offset=".25" stop-color="#0f5437"/>
        <stop offset="1" stop-color="#0b452e"/>
      </linearGradient>
      <linearGradient id="${uid}-luz" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#fff" stop-opacity=".1"/>
        <stop offset="1" stop-color="#000" stop-opacity=".22"/>
      </linearGradient>
      <pattern id="${uid}-hinchada" width="26" height="11" patternUnits="userSpaceOnUse">
        <circle cx="3" cy="3" r="1.5" fill="#e63946"/>
        <circle cx="9" cy="2" r="1.3" fill="#f1c7a3"/>
        <circle cx="14" cy="4" r="1.6" fill="#ffd166"/>
        <circle cx="20" cy="2.5" r="1.4" fill="#6cc7ff"/>
        <circle cx="24" cy="5" r="1.2" fill="#f2fff9"/>
        <circle cx="6" cy="8" r="1.4" fill="#38d39f"/>
        <circle cx="12" cy="8.5" r="1.3" fill="#e4577a"/>
        <circle cx="18" cy="8" r="1.5" fill="#f4a261"/>
        <circle cx="23" cy="9" r="1.2" fill="#b56576"/>
      </pattern>
      <pattern id="${uid}-cesped" width="64" height="8" patternUnits="userSpaceOnUse">
        <rect width="32" height="8" fill="rgba(255,255,255,.045)"/>
        <rect x="32" width="32" height="8" fill="rgba(0,0,0,.04)"/>
      </pattern>
    </defs>
    <rect width="400" height="200" fill="url(#${uid}-fondo)"/>
    <!-- plateas con hinchada chica -->
    <rect x="0" y="4" width="400" height="38" fill="#05130f"/>
    <rect x="0" y="7" width="400" height="33" fill="url(#${uid}-hinchada)" opacity=".8"/>
    <rect x="0" y="42" width="400" height="3" fill="rgba(255,255,255,.12)"/>
    <rect x="0" y="46" width="400" height="38" fill="#071a14"/>
    <rect x="0" y="48" width="400" height="34" fill="url(#${uid}-hinchada)" opacity=".95"/>
    <rect x="0" y="84" width="400" height="3" fill="rgba(255,255,255,.14)"/>
    <!-- valla publicitaria sin texto -->
    ${valla.map((c, i) => `<rect x="${i * 40}" y="88" width="40" height="12" fill="${c}" opacity="${i % 2 ? 0.82 : 0.68}"/>`).join("")}
    <!-- césped -->
    <rect x="0" y="100" width="400" height="100" fill="url(#${uid}-pasto)"/>
    <rect x="0" y="100" width="400" height="100" fill="url(#${uid}-cesped)"/>
    <rect x="0" y="100" width="400" height="100" fill="url(#${uid}-luz)"/>
    <!-- línea de banda, línea de meta y cuarto de círculo del córner -->
    <path d="M0 184 L330 128 L400 111" fill="none" stroke="rgba(244,255,250,.65)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M317.6 130.4 Q 333 146 342 125.2" fill="none" stroke="rgba(244,255,250,.55)" stroke-width="2" stroke-linecap="round"/>
    <!-- banderín del córner (la tela se mece con CSS) -->
    <ellipse cx="330" cy="129" rx="7" ry="2.2" fill="rgba(0,0,0,.32)"/>
    <line x1="330" y1="128" x2="330" y2="42" stroke="#e8f2ed" stroke-width="2.4" stroke-linecap="round"/>
    <g class="banderin-tela">
      <path d="M330 42 Q 344 37 360 44 L360 61 Q 344 54 330 60 Z" fill="#ffd166"/>
      <path d="M330 47 Q 344 43 356 48 L356 55 Q 344 50 330 55 Z" fill="#e63946" opacity=".9"/>
    </g>
    <circle cx="330" cy="41" r="2.2" fill="#f7fbf9"/>
  </svg>`;
}

/* ===================== Pelotas inspiradas en Mundiales ===================== */

const BALONES = [
  {
    nombre: "Telstar (México 1970)",
    fondo: "#f8f8f3",
    glow: "#f5f5f0",
    patron: () => {
      const centro = poligono(60, 60, 17, 5, -90);
      const fuera = Array.from({ length: 5 }, (_, k) => {
        const a = ((-90 + k * 72) * Math.PI) / 180;
        return `<polygon points="${poligono(60 + 43 * Math.cos(a), 60 + 43 * Math.sin(a), 15, 5, -54 + k * 72)}"/>`;
      }).join("");
      const costuras = Array.from({ length: 5 }, (_, k) => {
        const a = ((-90 + k * 72) * Math.PI) / 180;
        const b = ((-54 + k * 72) * Math.PI) / 180;
        return `<line x1="${(60 + 17 * Math.cos(a)).toFixed(1)}" y1="${(60 + 17 * Math.sin(a)).toFixed(1)}" x2="${(60 + 28 * Math.cos(b)).toFixed(1)}" y2="${(60 + 28 * Math.sin(b)).toFixed(1)}"/>`;
      }).join("");
      return `<g fill="none" stroke="rgba(20,20,20,.28)" stroke-width="1.5">${costuras}</g>
        <g fill="#171717"><polygon points="${centro}"/>${fuera}</g>`;
    },
  },
  {
    nombre: "Tango (Argentina 1978)",
    fondo: "#fbf7ec",
    glow: "#f1d9a6",
    patron: () => `<g fill="#1b1b1b">
        <path d="M60 3 C80 25 82 46 60 62 C38 46 40 25 60 3Z"/>
        <path d="M60 3 C80 25 82 46 60 62 C38 46 40 25 60 3Z" transform="rotate(120 60 60)"/>
        <path d="M60 3 C80 25 82 46 60 62 C38 46 40 25 60 3Z" transform="rotate(240 60 60)"/>
      </g>
      <g fill="none" stroke="#c7a25c" stroke-width="2">
        <path d="M60 3 C80 25 82 46 60 62 C38 46 40 25 60 3Z" transform="rotate(60 60 60)"/>
        <path d="M60 3 C80 25 82 46 60 62 C38 46 40 25 60 3Z" transform="rotate(180 60 60)"/>
        <path d="M60 3 C80 25 82 46 60 62 C38 46 40 25 60 3Z" transform="rotate(300 60 60)"/>
      </g>`,
  },
  {
    nombre: "Azteca (México 1986)",
    fondo: "#f9f2df",
    glow: "#f0b35a",
    patron: () => {
      const picos = Array.from({ length: 8 }, (_, k) =>
        `<path d="M60 10 l8 12 h-16 z" fill="${k % 2 ? "#d6452f" : "#1d7a4c"}" transform="rotate(${k * 45} 60 60)"/>`
      ).join("");
      return `${picos}
        <circle cx="60" cy="60" r="42" fill="none" stroke="#1d7a4c" stroke-width="5" stroke-dasharray="12 6"/>
        <circle cx="60" cy="60" r="30" fill="none" stroke="#d6452f" stroke-width="6" stroke-dasharray="16 7"/>
        <circle cx="60" cy="60" r="18" fill="none" stroke="#e9a12c" stroke-width="6" stroke-dasharray="6 5"/>
        <circle cx="60" cy="60" r="10" fill="#d6452f"/><circle cx="60" cy="60" r="4.5" fill="#f4c95d"/>`;
    },
  },
  {
    nombre: "Etrusco Unico (Italia 1990)",
    fondo: "#f5f0e3",
    glow: "#d8c49b",
    patron: () => {
      const negros = Array.from({ length: 6 }, (_, k) =>
        `<path d="M60 18 L70 38 L50 38 Z" fill="#1b1b1b" transform="rotate(${k * 60} 60 60)"/>`).join("");
      const dorados = Array.from({ length: 6 }, (_, k) =>
        `<path d="M60 25 L66 39 L54 39 Z" fill="#c49a2c" transform="rotate(${30 + k * 60} 60 60)"/>`).join("");
      return `<circle cx="60" cy="60" r="44" fill="none" stroke="#1b1b1b" stroke-width="3"/>
        <circle cx="60" cy="60" r="27" fill="none" stroke="#c49a2c" stroke-width="5"/>
        ${negros}${dorados}
        <circle cx="60" cy="60" r="12" fill="#1b1b1b"/><circle cx="60" cy="60" r="5" fill="#1e7a52"/>`;
    },
  },
  {
    nombre: "Questra (Estados Unidos 1994)",
    fondo: "#fbfbf8",
    glow: "#7fb4ff",
    patron: () => `<path d="M-6 82 C30 98 88 98 126 72" fill="none" stroke="#d6452f" stroke-width="9" opacity=".88"/>
      <path d="M-6 38 C30 18 88 20 126 42" fill="none" stroke="#9fb4c7" stroke-width="4" opacity=".8"/>
      <polygon points="${estrella(60, 60, 40, 15, 8, -90)}" fill="#1d5fa8"/>
      <polygon points="${estrella(60, 60, 21, 9, 8, -67.5)}" fill="#fbfbf8" opacity=".9"/>
      <circle cx="60" cy="60" r="7" fill="#d6452f"/>`,
  },
  {
    nombre: "Fevernova (Corea-Japón 2002)",
    fondo: "#fffdf5",
    glow: "#ffb347",
    patron: () => `<g fill="none" stroke-linecap="round">
        <path d="M-8 32 C28 10 76 54 128 24" stroke="#e63946" stroke-width="11" opacity=".9"/>
        <path d="M-8 58 C36 32 78 84 128 50" stroke="#f2b705" stroke-width="15" opacity=".92"/>
        <path d="M-8 84 C30 60 72 106 128 76" stroke="#1d6fb8" stroke-width="11" opacity=".9"/>
        <path d="M-8 45 C40 23 74 69 128 37" stroke="#fffdf5" stroke-width="3.5"/>
        <path d="M-8 71 C36 46 76 96 128 63" stroke="#fffdf5" stroke-width="3.5"/>
      </g>`,
  },
  {
    nombre: "Jabulani (Sudáfrica 2010)",
    fondo: "#fafafa",
    glow: "#ffd166",
    patron: () => `<g fill="none" stroke-linecap="round">
        <path d="M6 83 C26 54 44 84 62 58 C78 37 94 56 114 30" stroke="#e63946" stroke-width="9" opacity=".9"/>
        <path d="M4 60 C26 34 46 62 64 38 C82 16 96 36 116 12" stroke="#f4a23c" stroke-width="8" opacity=".9"/>
        <path d="M10 102 C30 76 48 102 66 80 C84 58 98 78 118 52" stroke="#2a9d8f" stroke-width="9" opacity=".9"/>
        <path d="M38 114 C44 86 66 96 76 62 C84 36 100 36 108 8" stroke="#3a86ff" stroke-width="8" opacity=".85"/>
      </g>
      <g fill="none" stroke="rgba(0,0,0,.16)" stroke-width="1.3">
        <path d="M2 72 C26 48 46 76 64 52 C82 30 98 48 118 22"/>
        <path d="M22 112 C36 90 54 112 72 88 C88 68 102 86 122 62"/>
      </g>`,
  },
  {
    nombre: "Brazuca (Brasil 2014)",
    fondo: "#ffffff",
    glow: "#ff9d3c",
    patron: () => `<g fill="none" stroke-linecap="round">
        <path d="M4 42 C32 14 58 50 84 36 C100 28 108 20 118 16" stroke="#ff7a00" stroke-width="10"/>
        <path d="M0 72 C28 52 52 90 82 68 C102 54 110 62 124 44" stroke="#1b1b1b" stroke-width="8"/>
        <path d="M16 112 C32 86 62 104 84 80 C100 62 112 70 122 52" stroke="#2bb673" stroke-width="9"/>
        <path d="M40 6 C48 30 74 22 88 44 C96 58 108 48 118 60" stroke="#1e88e5" stroke-width="8"/>
      </g>
      <g fill="none" stroke="rgba(255,255,255,.6)" stroke-width="2">
        <path d="M8 42 C34 19 59 52 85 38"/>
        <path d="M19 110 C34 88 63 102 84 80"/>
      </g>`,
  },
  {
    nombre: "Al Rihla (Qatar 2022)",
    fondo: "#fdf6e3",
    glow: "#ff7b6b",
    patron: () => `<g>
        <path d="M-4 62 C18 38 38 18 58 0 L76 0 C50 28 28 50 4 76 Z" fill="#1d3557" opacity=".92"/>
        <path d="M6 92 C26 60 46 38 68 10 L98 6 C80 34 58 68 36 100 Z" fill="#e63946" opacity=".9"/>
        <path d="M24 112 C48 78 74 44 108 10 L127 22 C100 54 76 88 56 120 Z" fill="#f4b942" opacity=".9"/>
        <path d="M54 124 C74 90 96 62 126 38 L132 64 C110 88 92 108 78 130 Z" fill="#008f8c" opacity=".9"/>
        <g fill="none" stroke="#fff" stroke-width="2" opacity=".65">
          <path d="M6 92 C26 60 46 38 68 10"/>
          <path d="M24 112 C48 78 74 44 108 10"/>
          <path d="M54 124 C74 90 96 62 126 38"/>
        </g>
      </g>`,
  },
];

let ultimoBalon = -1;

export const NOMBRES_BALONES = BALONES.map((b) => b.nombre);

/** Devuelve una pelota distinta cada vez (evita repetir la anterior). */
export function svgBalonMundial(rng = Math.random) {
  let i = Math.floor(rng() * BALONES.length);
  if (BALONES.length > 1 && i === ultimoBalon) {
    i = (i + 1 + Math.floor(rng() * (BALONES.length - 1))) % BALONES.length;
  }
  ultimoBalon = i;
  const b = BALONES[i];
  const uid = `balon-${++seqSvg}`;
  return `<svg class="balon-mundial" viewBox="0 0 120 120" role="img" aria-label="Pelota inspirada en ${b.nombre}" style="--balon-glow:${b.glow}">
    <defs>
      <clipPath id="${uid}-clip"><circle cx="60" cy="60" r="52"/></clipPath>
      <radialGradient id="${uid}-luz" cx="36%" cy="28%" r="78%">
        <stop offset="0%" stop-color="#fff" stop-opacity=".6"/>
        <stop offset="32%" stop-color="#fff" stop-opacity=".12"/>
        <stop offset="72%" stop-color="#000" stop-opacity=".04"/>
        <stop offset="100%" stop-color="#000" stop-opacity=".42"/>
      </radialGradient>
    </defs>
    <ellipse cx="60" cy="115" rx="33" ry="4.5" fill="rgba(0,0,0,.32)"/>
    <g clip-path="url(#${uid}-clip)">
      <circle cx="60" cy="60" r="52" fill="${b.fondo}"/>
      ${b.patron()}
      <circle cx="60" cy="60" r="52" fill="url(#${uid}-luz)"/>
    </g>
    <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(0,0,0,.38)" stroke-width="2"/>
    <path d="M25 43 A42 42 0 0 1 53 16" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="3.5" stroke-linecap="round"/>
  </svg>`;
}
