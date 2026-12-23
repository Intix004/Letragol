// Configuración de Letragol.
//
// RECOMENDACIONES ANÓNIMAS:
// Elegí UNA de estas dos opciones antes de publicar el juego.
//
// Opción A (la más simple): pegá el token de FormSubmit
//   (https://formsubmit.co) en `tokenFormSubmit`. Las recomendaciones se envían
//   sin que el visitante se registre y tu email no queda expuesto en la página.
//   El token se recibe por mail al hacer la primera prueba y después hay que
//   confirmarlo una vez desde el enlace de activación.
//
// Opción B: poné la URL de tu propio endpoint (por ejemplo un Worker, un
//   formulario propio, etc.). Recibe un POST JSON:
//   { mensaje, alias, juego: "Letragol", fecha }
//
// Si dejás las dos vacías, las recomendaciones se guardan SOLO en el
// dispositivo (localStorage) y no te llegan: sirve para probar la pantalla.

export const CONFIG = {
  tokenFormSubmit: "d18c5aa303038d8a5dd2a24ebd7a2d1b", // identifica el formulario de FormSubmit sin exponer el email
  endpointRecomendaciones: "", // ej: "https://mi-endpoint.workers.dev/recs"
  creador: {
    nombre: "Inti",
    x: "@RadarBVB", // usuario de X tal como se muestra
    xUrl: "https://x.com/RadarBVB",
    aclaracion: "Cuenta personal de hincha, no oficial y sin vínculo con ningún club.",
  },
};
