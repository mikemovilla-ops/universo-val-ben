// Historial de versiones de la app. Añade una entrada nueva ARRIBA del todo
// cada vez que despliegues una mejora — `APP_VERSION` se calcula siempre a
// partir de la primera entrada, así que no hace falta tocar nada más. El
// pop-up de novedades (components/VersionPopup.tsx) usa este mismo listado
// para mostrar, a cada uno, lo que ha cambiado desde la última vez que
// entró. Los textos van en lenguaje de usuario, no técnico (los leen los
// padres).
export type Cambio =
  | string
  | {
      texto: string;
      // Etiqueta destacada al lado del texto, p.ej. "Idea de mamá" — para
      // dar crédito a de dónde vino la idea.
      origen: string;
    };

export type EntradaVersion = {
  version: string;
  fecha: string; // YYYY-MM-DD
  cambios: Cambio[];
  // Marca un hito — /novedades y el pop-up dibujan una línea divisoria
  // encima de esta entrada.
  hito?: boolean;
};

// Hasta que la app se presente a la familia (24/12/2026), todos los cambios
// van a esta entrada 1.0.0: para ellos será la primera versión. A partir
// de ahí, cada cambio visible lleva una entrada nueva arriba.
export const HISTORIAL_VERSIONES: EntradaVersion[] = [
  {
    version: "1.0.0",
    fecha: "2026-12-24",
    hito: true,
    cambios: [
      "🎉 Primera versión de Universo Val-Ben, la app de la familia.",
      "🌳 Familia: el árbol con todos, sobre la silueta de un árbol. Cada uno en un retrato redondo con su nombre en una cinta, las parejas unidas por un ♥ (o por unos anillos, si están casados) y justo encima de sus hijos. Los 5, más grandes y en burdeos. En el móvil se abre ya reducido para que se vean los 5 y sus parejas de un vistazo; se desliza de lado, y se puede acercar o alejar pellizcando con dos dedos o con los botones − + y ⤢ (ver todo).",
      "➕ Cada uno completa su parte del árbol: desde tu ficha puedes añadir a tu pareja, a tus hijos y a tus padres, y desde la de tus padres y abuelos, a los suyos.",
      "🔍 Debajo del árbol, todos por orden alfabético, con un buscador (por nombre, apellido o mote; da igual poner tildes).",
      "🪪 La ficha de cada uno empieza con su «Documento Nacional de Familia», como un DNI: foto, nombre, apellidos, mote, nacimiento, edad y qué es para ti (tu abuela, tu primo, tu cuñada…). Debajo, en apartados que se pliegan y despliegan: contacto (con botón para llamar o escribir por WhatsApp, y a qué correo le llegan los avisos si no es el de siempre), su familia, hitos, anécdotas, curiosidades y las fotos en las que sale.",
      "⭐ Hitos ya preparados para rellenar (primera palabra, cuándo aprendió a nadar, a montar en bici…) y los que queráis añadir. Si pones el año (y el mes, si te acuerdas), sale solo a qué edad fue. Los rellenan cada uno, sus padres, abuelos, tíos y hermanos. Y una anécdota o curiosidad la puede contar cualquiera, en la ficha de cualquiera.",
      "🎂 Si hoy es el cumpleaños de alguien, sale bien grande en la pantalla de inicio, con botón para llamarle. Y debajo, los próximos cumpleaños.",
      "🍲 Recetas: pídeselas a tus padres, abuelos, tíos o hermanos (a uno o a varios), y cualquiera de ellos la escribe: primero los ingredientes, luego los pasos, con fotos. Las que te piden a ti te salen marcadas «Para ti», y si tienes alguna pedida o a medio escribir, sale un puntito rojo en «Recetas». Aviso por email al pedirla y al terminarla. Cualquiera puede compartir también una receta suya sin que se la pidan. Buscador por nombre o ingrediente.",
      "📷 Álbum: sube fotos con un pie, el lugar y la fecha, y etiqueta a quien sale. Salen de la más reciente a la más antigua, y puedes ver solo las de un año o las de una persona.",
      "⏳ Siempre se nota cuando la app está cargando: una barra arriba y, si tarda un poco, un aviso «Cargando…» abajo.",
      "❓ Ayuda con instrucciones paso a paso, incluido cómo ponerla como una app en el móvil.",
      "🔑 Entrar sin Gmail: escribe tu email (Hotmail, Yahoo…) y te llega un enlace para entrar. Puedes entrar con el email principal de tu ficha o con el «otro email».",
      "🙋 ¿Quién eres?: si entras con un email que la app no conoce, eliges tu nombre de la lista y el administrador lo aprueba con un clic.",
      "💡 Sugerencias: ¿se te ocurre algo para mejorar la app o algo no funciona? Cuéntaselo al administrador desde «Sugerencias» (en el móvil, en «Más»).",
    ],
  },
];

export const APP_VERSION = HISTORIAL_VERSIONES[0].version;
