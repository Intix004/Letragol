// Pruebas de la lógica pura de Letragol. Correr con: bun test_logica.js
import assert from "node:assert/strict";
import {
  LETRAS, PALABRAS, ZONAS, DIFICULTADES, normalizar, patron, estaCompleta,
  botEligeLetra, elegirPalabraBot, elegirMuestraPalabras, zonaAlAzar,
  nombreZona, resultadoPenal, MAX_FALLOS, GOLES_PARA_GANAR,
  RONDAS_TRABADAS_PARA_EMPATE, PALABRAS_POR_TANDA,
  EVENTOS_PENAL, sortearEventoPenal, elegirVictimaAlien, ganadorPorEventoFatal,
} from "./logica.js";
import {
  escapar, colorSeguro, nombreSeguro, svgPersonaje, svgPersonajeEspalda,
  svgArbitro, svgArcoMini, svgTribuna, svgBalonMundial, NOMBRES_BALONES,
  svgArcoPenal, svgLineasCampo, svgPelotaChica, svgFondoFestejo,
  svgPolicia, svgNaveAlien,
} from "./personajes.js";

let pasadas = 0;
function ok(nombre, fn) {
  fn();
  pasadas++;
  console.log("  ok -", nombre);
}

function seq(valores) {
  let i = 0;
  return () => valores[i++];
}

ok("normalizar saca tildes y conserva la Ñ", () => {
  assert.equal(normalizar("Córner"), "CORNER");
  assert.equal(normalizar("caño"), "CAÑO");
  assert.equal(normalizar("España"), "ESPAÑA");
  assert.equal(normalizar("  fútbol!! "), "FUTBOL");
  assert.equal(normalizar("ñandú"), "ÑANDU");
  assert.equal(normalizar("NiÑo"), "NIÑO");
  assert.equal(normalizar("123 áéíóúü"), "AEIOUU");
});

ok("teclado y lista amplia de palabras", () => {
  assert.equal(LETRAS.length, 27);
  assert.ok(LETRAS.includes("Ñ"));
  assert.ok(PALABRAS.length >= 250, `palabras: ${PALABRAS.length}`);
  assert.equal(new Set(PALABRAS).size, PALABRAS.length, "sin duplicadas");
  for (const p of PALABRAS) {
    assert.match(p, /^[A-ZÑ]+$/, `palabra invalida: ${p}`);
    assert.equal(normalizar(p), p);
  }
  assert.ok(PALABRAS.includes("CAÑO"));
  assert.ok(PALABRAS.includes("TRAVESAÑO"));
  assert.ok(PALABRAS.includes("CORNER"));
  assert.ok(!PALABRAS.includes("CÓRNER"));
});

ok("hay pares que se confunden a propósito", () => {
  const pares = [
    ["KANE", "KANTE"], ["XAVI", "XABI"], ["KROOS", "CROSS"],
    ["MODRIC", "MADRID"], ["RIVER", "RIVAL"], ["CENTRAL", "CENTRO"],
    ["CHILENA", "CHILENITA"],
  ];
  for (const [a, b] of pares) {
    assert.ok(PALABRAS.includes(a), `falta ${a}`);
    assert.ok(PALABRAS.includes(b), `falta ${b}`);
    assert.equal(a.length === b.length || Math.abs(a.length - b.length) <= 2, true);
  }
});

ok("incluye equipos, selecciones, jugadores y estadios", () => {
  for (const w of [
    "BOCA", "RIVER", "BARCELONA", "JUVENTUS", "ARGENTINA", "BRASIL",
    "MESSI", "MARADONA", "MBAPPE", "BOMBONERA", "CAMPNOU", "VAR",
    "OFFSIDE", "TRAVESAÑO",
  ]) {
    assert.ok(PALABRAS.includes(w), `falta ${w}`);
  }
});

ok("patrón del ahorcado", () => {
  assert.equal(patron("BOTINES", new Set()), "B______");
  assert.equal(patron("BOTINES", new Set(["S"])), "B_____S");
  assert.equal(patron("BOTINES", new Set(["O", "T", "I", "N", "E", "S"])), "BOTINES");
  assert.equal(patron("CAÑO", new Set(["A", "Ñ"])), "CAÑ_");
  assert.equal(patron("CAÑO", new Set(["A", "N", "O"])), "CA_O");
  assert.equal(patron("CAÑO", new Set(["A", "Ñ", "O"])), "CAÑO");
});

ok("palabra completa", () => {
  assert.equal(estaCompleta("BOTINES", new Set()), false);
  assert.equal(estaCompleta("BOTINES", new Set(["O", "T", "I", "N", "E"])), false);
  assert.equal(estaCompleta("BOTINES", new Set(["O", "T", "I", "N", "E", "S"])), true);
  assert.equal(estaCompleta("CAÑO", new Set(["A", "Ñ", "O"])), true);
  assert.equal(estaCompleta("CAÑO", new Set(["A", "N", "O"])), false);
});

ok("el bot elige letras según su probabilidad", () => {
  assert.equal(botEligeLetra("GOL", new Set(), seq([0.1, 0.0])), "O");
  assert.equal(botEligeLetra("GOL", new Set(["O"]), seq([0.1, 0.0])), "L");
  assert.equal(botEligeLetra("GOL", new Set(), seq([0.9, 0.0])), "A");
  assert.equal(botEligeLetra("GOL", new Set(LETRAS), seq([0.1, 0.1])), null);
  // Con probabilidad 0 nunca apunta a una letra de la palabra: cae en el abecedario (A)
  assert.equal(botEligeLetra("GOL", new Set(), seq([0.0, 0.0]), 0), "A");
  // Con probabilidad 1 siempre apunta a una pendiente (O)
  assert.equal(botEligeLetra("GOL", new Set(), seq([0.99, 0.0]), 1), "O");
});

ok("dificultades del bot", () => {
  assert.deepEqual(Object.keys(DIFICULTADES), ["facil", "normal", "dificil"]);
  assert.equal(DIFICULTADES.facil.nombre, "Usuario de twitter");
  assert.equal(DIFICULTADES.normal.nombre, "Streamer de Fútbol");
  assert.equal(DIFICULTADES.dificil.nombre, "Abuelo viudo");
  // Las descripciones se mantienen tal como estaban antes.
  assert.equal(DIFICULTADES.facil.descripcion, "El bot se distrae scrolleando: piensa lento y se equivoca bastante.");
  assert.equal(DIFICULTADES.normal.descripcion, "El bot reacciona al chat y juega a ritmo normal.");
  assert.equal(DIFICULTADES.dificil.descripcion, "El bot mira fútbol desde 1960: adivina rapidísimo y casi no falla.");

  // Cada nivel hereda la dificultad del siguiente: Usuario de twitter tiene
  // lo que antes era Streamer; Streamer tiene lo que antes era Abuelo viudo.
  assert.equal(DIFICULTADES.facil.probAcierto, 0.5);
  assert.equal(DIFICULTADES.facil.esperaMin, 3000);
  assert.equal(DIFICULTADES.facil.esperaMax, 4800);
  assert.equal(DIFICULTADES.normal.probAcierto, 0.7);
  assert.equal(DIFICULTADES.normal.esperaMin, 1800);
  assert.equal(DIFICULTADES.normal.esperaMax, 3000);
  // Y Abuelo viudo quedó más difícil que antes: más acierto y menos espera.
  assert.equal(DIFICULTADES.dificil.probAcierto, 0.85);
  assert.equal(DIFICULTADES.dificil.esperaMin, 1200);
  assert.equal(DIFICULTADES.dificil.esperaMax, 2000);
  assert.ok(DIFICULTADES.dificil.probAcierto > 0.7);
  assert.ok(DIFICULTADES.dificil.esperaMax < 3000);

  // La escala sigue siendo monótona: más difícil = más acierto y menos espera.
  assert.ok(DIFICULTADES.facil.probAcierto < DIFICULTADES.normal.probAcierto);
  assert.ok(DIFICULTADES.normal.probAcierto < DIFICULTADES.dificil.probAcierto);
  assert.ok(DIFICULTADES.facil.esperaMin > DIFICULTADES.normal.esperaMin);
  assert.ok(DIFICULTADES.normal.esperaMin > DIFICULTADES.dificil.esperaMin);
  assert.ok(DIFICULTADES.facil.esperaMax > DIFICULTADES.normal.esperaMax);
  assert.ok(DIFICULTADES.normal.esperaMax > DIFICULTADES.dificil.esperaMax);
});

ok("elegir palabra del bot", () => {
  const lista = ["GOL", "PENAL", "ARCO"];
  assert.equal(elegirPalabraBot(lista, "PENAL", () => 0), "GOL");
  assert.equal(elegirPalabraBot(lista, "GOL", () => 0.01), "PENAL");
  assert.equal(elegirPalabraBot(lista, "GOL", () => 0.99), "ARCO");
  const p = elegirPalabraBot(PALABRAS, "MESSI");
  assert.ok(p && p !== "MESSI");
  assert.ok(PALABRAS.includes(p));
});

ok("tanda de 10 palabras al azar", () => {
  assert.equal(PALABRAS_POR_TANDA, 10);
  const muestra = elegirMuestraPalabras(PALABRAS, 10, () => 0.42);
  assert.equal(muestra.length, 10);
  assert.equal(new Set(muestra).size, 10);
  for (const p of muestra) assert.ok(PALABRAS.includes(p));
  // con rng 0 queda el orden original recortado a 10
  assert.deepEqual(elegirMuestraPalabras(["A", "B", "C", "D"], 2, () => 0), ["A", "B"]);
  // si la lista es más corta que la cantidad pedida, devuelve lo que hay
  assert.equal(elegirMuestraPalabras(["A", "A", "B"], 10, () => 0).length, 2);
  // dos tandas con distinto azar no son siempre las mismas
  const otra = elegirMuestraPalabras(PALABRAS, 10, () => 0.77);
  assert.notDeepEqual(muestra, otra);
});

ok("zonas del arco", () => {
  assert.equal(ZONAS.length, 6);
  assert.equal(zonaAlAzar(() => 0), "IA");
  assert.equal(zonaAlAzar(() => 0.999999), "DB");
  assert.equal(nombreZona("CA"), "Centro arriba");
  assert.deepEqual(ZONAS.map((z) => z.id), ["IA", "CA", "DA", "IB", "CB", "DB"]);
});

ok("penal: laterales exigen zona exacta", () => {
  assert.equal(resultadoPenal("IA", "IA"), "atajada");
  assert.equal(resultadoPenal("IA", "IB"), "gol");
  assert.equal(resultadoPenal("DB", "DB"), "atajada");
  assert.equal(resultadoPenal("DB", "DA"), "gol");
  assert.equal(resultadoPenal("IB", "DA"), "gol");
});

ok("penal: arquero al centro contra remate lateral no ataja", () => {
  assert.equal(resultadoPenal("IA", "CA"), "gol");
  assert.equal(resultadoPenal("DB", "CB"), "gol");
});

ok("penal: pateador al centro y arquero lateral es gol", () => {
  assert.equal(resultadoPenal("CA", "IA"), "gol");
  assert.equal(resultadoPenal("CB", "DB"), "gol");
  assert.equal(resultadoPenal("CA", "CA", () => 0), "atajada");
  assert.equal(resultadoPenal("CA", "CA", () => 0.7), "gol");
});

ok("penal: centro contra centro da 50% sin importar altura", () => {
  assert.equal(resultadoPenal("CB", "CA", () => 0.49), "atajada");
  assert.equal(resultadoPenal("CA", "CB", () => 0.5), "gol");
  assert.equal(resultadoPenal("CB", "CA", () => 0.99), "gol");
});

ok("eventos inesperados durante el penal", () => {
  assert.deepEqual(
    Object.fromEntries(Object.entries(EVENTOS_PENAL).map(([k, v]) => [k, v.prob])),
    {
      ligamentos: 0.02, muerte: 0.005, resbalon: 0.05,
      distraido: 0.005, policia: 0.005, alien: 0.002,
    }
  );
  assert.equal(EVENTOS_PENAL.ligamentos.fatal, true);
  assert.equal(EVENTOS_PENAL.muerte.fatal, true);
  assert.equal(EVENTOS_PENAL.resbalon.fatal, false);
  assert.equal(EVENTOS_PENAL.distraido.fatal, false);
  assert.equal(EVENTOS_PENAL.policia.fatal, true);
  assert.equal(EVENTOS_PENAL.alien.fatal, true);
  const probTotal = Object.values(EVENTOS_PENAL).reduce((total, e) => total + e.prob, 0);
  assert.ok(Math.abs(probTotal - 0.087) < 1e-12, `prob total: ${probTotal}`);

  // Bordes de cada franja: 0-1.99% ligamentos, 2-2.49% muerte,
  // 2.5-7.49% resbalón, 7.5-7.99% distraído, 8-8.49% policía,
  // 8.5-8.69% alien, 8.7%+ sin evento.
  assert.equal(sortearEventoPenal(() => 0), "ligamentos");
  assert.equal(sortearEventoPenal(() => 0.0199), "ligamentos");
  assert.equal(sortearEventoPenal(() => 0.02), "muerte");
  assert.equal(sortearEventoPenal(() => 0.0249), "muerte");
  assert.equal(sortearEventoPenal(() => 0.025), "resbalon");
  assert.equal(sortearEventoPenal(() => 0.0749), "resbalon");
  assert.equal(sortearEventoPenal(() => 0.075), "distraido");
  assert.equal(sortearEventoPenal(() => 0.0799), "distraido");
  assert.equal(sortearEventoPenal(() => 0.08), "policia");
  assert.equal(sortearEventoPenal(() => 0.0849), "policia");
  assert.equal(sortearEventoPenal(() => 0.085), "alien");
  assert.equal(sortearEventoPenal(() => 0.0869), "alien");
  assert.equal(sortearEventoPenal(() => 0.087), null);
  assert.equal(sortearEventoPenal(() => 0.5), null);
  assert.equal(sortearEventoPenal(() => 0.9999), null);

  // Con 100000 tiradas repartidas, las frecuencias dan exactamente las pedidas.
  const total = 100000;
  const cuenta = {
    ligamentos: 0, muerte: 0, resbalon: 0, distraido: 0, policia: 0, alien: 0, nada: 0,
  };
  for (let i = 0; i < total; i++) {
    const evento = sortearEventoPenal(() => (i + 0.5) / total);
    cuenta[evento || "nada"]++;
  }
  assert.equal(cuenta.ligamentos, total * 0.02);
  assert.equal(cuenta.muerte, total * 0.005);
  assert.equal(cuenta.resbalon, total * 0.05);
  assert.equal(cuenta.distraido, total * 0.005);
  assert.equal(cuenta.policia, total * 0.005);
  assert.equal(cuenta.alien, total * 0.002);
  assert.equal(cuenta.nada, total * 0.913);

  // La nave se lleva al pateador o al arquero mitad y mitad.
  assert.equal(elegirVictimaAlien(() => 0), "pateador");
  assert.equal(elegirVictimaAlien(() => 0.4999), "pateador");
  assert.equal(elegirVictimaAlien(() => 0.5), "arquero");
  assert.equal(elegirVictimaAlien(() => 0.9999), "arquero");

  // Quién gana la partida según el evento fatal y quién pateaba.
  assert.equal(ganadorPorEventoFatal("ligamentos", null, "jugador"), "bot");
  assert.equal(ganadorPorEventoFatal("ligamentos", null, "bot"), "jugador");
  assert.equal(ganadorPorEventoFatal("muerte", null, "jugador"), "bot");
  assert.equal(ganadorPorEventoFatal("muerte", null, "bot"), "jugador");
  assert.equal(ganadorPorEventoFatal("policia", null, "jugador"), "bot");
  assert.equal(ganadorPorEventoFatal("policia", null, "bot"), "jugador");
  // Si patea el jugador y se lo llevan a él, gana el bot; si se llevan al
  // arquero (bot), gana el jugador. Y al revés cuando patea el bot.
  assert.equal(ganadorPorEventoFatal("alien", "pateador", "jugador"), "bot");
  assert.equal(ganadorPorEventoFatal("alien", "arquero", "jugador"), "jugador");
  assert.equal(ganadorPorEventoFatal("alien", "pateador", "bot"), "jugador");
  assert.equal(ganadorPorEventoFatal("alien", "arquero", "bot"), "bot");
});

ok("constantes del juego", () => {
  assert.equal(MAX_FALLOS, 7);
  assert.equal(GOLES_PARA_GANAR, 3);
  assert.equal(RONDAS_TRABADAS_PARA_EMPATE, 5);
});

ok("personajes, árbitro, tribuna y pelotas", () => {
  assert.equal(escapar('<b>"x"&</b>'), "&lt;b&gt;&quot;x&quot;&amp;&lt;/b&gt;");
  assert.equal(colorSeguro("javascript:alert(1)", "#123456"), "#123456");
  assert.equal(nombreSeguro("   ", "VOS"), "VOS");

  const arquero = svgPersonaje({ primario: "#112233", secundario: "#ffffff" }, { arquero: true });
  assert.ok(arquero.includes("guantes de arquero"));
  assert.ok(arquero.includes("manoplas acolchadas"));
  assert.ok(arquero.includes('translate(13 71)') && arquero.includes('translate(107 71)'));
  assert.ok(arquero.includes('class="guante-estirada guante-izq"'));
  assert.ok(arquero.includes('class="guante-estirada guante-der"'));
  assert.ok(arquero.includes('<g transform="scale(-1 1)">'));
  assert.ok(arquero.includes('class="brazo brazo-izq" d="M35 63 H8"'));
  assert.ok(arquero.includes('class="brazo brazo-der" d="M85 63 H112"'));
  assert.ok((arquero.match(/class="guante guante-cerrado"/g) || []).length === 2);
  assert.ok((arquero.match(/class="guante guante-abierto"/g) || []).length === 2);
  assert.ok((arquero.match(/class="dedo d[1-4]"/g) || []).length === 8);
  assert.ok(arquero.includes("#112233") && arquero.includes("#ffffff"));
  assert.ok(!svgPersonaje({ primario: "#112233" }).includes("guantes de arquero"));
  // El arquero del bot también tiene guantes, sin importar quién ataje.
  const arqueroBot = svgPersonaje({ primario: "#112233" }, { arquero: true, esBot: true });
  assert.ok((arqueroBot.match(/manoplas acolchadas/g) || []).length === 1);
  assert.ok((arqueroBot.match(/width="20" height="23"/g) || []).length === 2);
  assert.ok(arqueroBot.includes('<circle cx="60" cy="3" r="3"'));

  const espalda = svgPersonajeEspalda({ primario: "#112233", secundario: "#ffffff" }, { esBot: true });
  assert.ok(espalda.includes("pj-espalda"));
  assert.ok(espalda.includes(">10<"));
  assert.ok(!espalda.includes("cx=\"53\""), "de espaldas no tiene ojos de frente");
  assert.ok(espalda.includes("<line x1=\"60\" y1=\"9\""), "el bot conserva su antenita");

  // Variante festeja: brazos levantados y ojos cerrados de alegría.
  const festeja = svgPersonaje({ primario: "#112233", secundario: "#ffffff" }, { festeja: true });
  assert.ok(festeja.includes("brazos levantados festejando"));
  assert.ok(festeja.includes("M53 35 Q60 44 67 35 Z"));
  assert.ok(!festeja.includes('<circle cx="53" cy="29"'), "festejando cierra los ojos");
  assert.ok(!svgPersonaje({ primario: "#112233" }).includes("brazos levantados"));
  const espaldaFesteja = svgPersonajeEspalda(
    { primario: "#112233", secundario: "#ffffff" },
    { esBot: true, dorsal: "7", festeja: true }
  );
  assert.ok(espaldaFesteja.includes("M36 64 L19 38") && espaldaFesteja.includes(">7<"));
  const fondoFestejo = svgFondoFestejo();
  assert.ok(fondoFestejo.includes("festejo-fondo-svg"));
  assert.ok(fondoFestejo.includes('viewBox="0 0 400 200"'));
  assert.ok(fondoFestejo.includes('class="banderin-tela"'));
  assert.ok(fondoFestejo.includes("-hinchada") && fondoFestejo.includes("-cesped"));

  const arbitro = svgArbitro();
  assert.ok(arbitro.includes("brazo-senal"));
  assert.ok(arbitro.includes("silbato"));
  assert.ok(arbitro.includes("silbido"));
  assert.ok(svgArcoMini().includes("arco-mini-svg"));

  // Policías del evento de captura y nave alienígena.
  const poli = svgPolicia();
  assert.ok(poli.includes('class="pj-svg poli-svg"'));
  assert.ok(poli.includes("gorra de policía") && poli.includes("#2c5aa0"));
  assert.ok(poli.includes("brazo derecho extendido"));
  const nave = svgNaveAlien();
  assert.ok(nave.includes('class="nave-svg"'));
  assert.ok(nave.includes("cúpula") && nave.includes("nave-luz"));
  assert.ok(nave.includes("<circle") && nave.includes("#7bf7d4"));

  // Tribuna liviana: plantillas en <defs> reutilizadas con <use> (sin animar
  // a cada hincha) y cacheada para no regenerar el SVG en cada pantalla.
  const tribuna = svgTribuna();
  assert.ok(tribuna.includes('viewBox="0 0 420 290"'));
  assert.ok(tribuna.includes("tribunaCache") === false);
  assert.ok((tribuna.match(/id="lgh\d+"/g) || []).length === 14);
  assert.ok((tribuna.match(/<circle cx="0" cy="-4\.1"/g) || []).length === 14);
  const usos = (tribuna.match(/<use href="#lgh\d+"/g) || []).length;
  assert.ok(usos > 300, `esperaba más de 300 hinchas reutilizados, hubo ${usos}`);
  assert.ok(!tribuna.includes("saltarin"), "la tribuna no anima hincha por hincha");
  assert.ok(tribuna.includes("#e63946"));
  assert.equal(svgTribuna(), tribuna, "la tribuna se devuelve cacheada");

  // Arco rectangular (marco a 90°, más ancho que alto), con red y postes.
  const arco = svgArcoPenal();
  assert.ok(arco.includes("arco-penal-svg"));
  assert.ok(arco.includes('viewBox="0 0 400 200"'));
  assert.ok(arco.includes("patternTransform=\"rotate(45)\""));
  assert.ok(arco.includes("M30 166 V26 H370 V166"));
  assert.ok(arco.includes("stroke-linejoin=\"miter\""));
  assert.ok(!arco.includes("stroke-linejoin=\"round\""), "el marco no tiene esquinas redondeadas");
  const campo = svgLineasCampo();
  assert.ok(campo.includes("campo-svg") && campo.includes("non-scaling-stroke"));
  assert.ok(campo.includes('cy="78.4"'), "el punto del penal coincide con la pelota");
  const pelota = svgPelotaChica();
  assert.ok(pelota.includes("pelota-svg") && pelota.includes("clipPath"));

  assert.ok(NOMBRES_BALONES.length >= 8);
  let anterior = "";
  for (let i = 0; i < 25; i++) {
    const svg = svgBalonMundial();
    const nombre = svg.match(/inspirada en ([^"]+)/)[1];
    assert.notEqual(nombre, anterior, "no repite la pelota anterior");
    assert.ok(svg.includes("<svg") && svg.includes("balon-mundial"));
    anterior = nombre;
  }
});

console.log(`\n${pasadas} grupos de pruebas OK`);
