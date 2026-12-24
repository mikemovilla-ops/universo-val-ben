import type { Familia } from "@/lib/familia";

// Quién puede hacer qué. Funciones puras (sin base de datos) para poder
// probarlas y usarlas igual en páginas y en la API.
export type Quien = {
  isAdmin: boolean;
  personaId: string | null;
  esNucleo: boolean; // es uno de los 5
};

// Añadir/borrar personas y cambiar relaciones: solo el admin.
export function puedeGestionarFamilia(q: Quien): boolean {
  return q.isAdmin;
}

// Cómo puede editar alguien la ficha de una persona:
//  - "admin": todo (también relaciones, "uno de los 5"...).
//  - "propio": la suya: contacto, foto, mote, "sobre mí", avisos y si está
//    casado/a con su pareja.
//  - "familiar": la de su pareja, la de sus hijos, y la de sus ancestros
//    (padres, abuelos...) que no tienen cuenta en la app: lo mismo que
//    "propio" más nombre, apellidos, email para entrar y fallecimiento. A un
//    ancestro con cuenta no, para que nadie le cambie el email con el que
//    entra y lo deje fuera.
//  - null: no puede editarla.
export type NivelEdicion = "admin" | "propio" | "familiar";

export function nivelEdicion(
  q: Quien,
  personaId: string,
  familia: Familia,
  tieneCuenta: boolean
): NivelEdicion | null {
  if (q.isAdmin) return "admin";
  if (!q.personaId) return null;
  if (q.personaId === personaId) return "propio";
  if (familia.pareja(q.personaId) === personaId) return "familiar";
  if (familia.hijos(q.personaId).includes(personaId)) return "familiar";
  if (!tieneCuenta && familia.ancestros(q.personaId).includes(personaId)) return "familiar";
  return null;
}

export function puedeEditarPersona(q: Quien, personaId: string, familia: Familia, tieneCuenta: boolean): boolean {
  return nivelEdicion(q, personaId, familia, tieneCuenta) !== null;
}

// "Añadir padre/madre" a alguien: el admin, a cualquiera; los demás, a sí
// mismos y a sus ancestros (para ir subiendo: tus padres, tus abuelos...).
// Siempre que le falte alguno de los dos.
export function puedeAnadirProgenitorDe(q: Quien, hijoId: string, familia: Familia): boolean {
  if (familia.progenitores(hijoId).length >= 2) return false;
  if (q.isAdmin) return true;
  if (!q.personaId) return false;
  return q.personaId === hijoId || familia.ancestros(q.personaId).includes(hijoId);
}

// Dar de alta a alguien nuevo. El admin, a cualquiera. Los demás, solo a su
// núcleo: a su pareja (si no tiene) o a un hijo suyo (con su pareja como el
// otro progenitor, o sin otro).
export function puedeAnadirPersona(
  q: Quien,
  rel: { progenitor1Id: string | null; progenitor2Id: string | null; parejaId: string | null },
  familia: Familia
): boolean {
  if (q.isAdmin) return true;
  const yo = q.personaId;
  if (!yo) return false;
  const progenitores = [rel.progenitor1Id, rel.progenitor2Id].filter((x): x is string => !!x);
  // Su pareja: sin padres puestos y sin pareja previa
  if (rel.parejaId === yo) return progenitores.length === 0 && !familia.pareja(yo);
  // Un hijo suyo: uno de los progenitores es él/ella y el otro (si hay) su
  // pareja; el hijo no se crea ya emparejado con nadie.
  if (rel.parejaId) return false;
  if (!progenitores.includes(yo)) return false;
  const otro = progenitores.find((p) => p !== yo);
  return !otro || otro === familia.pareja(yo);
}

// Hitos de alguien (datos más "oficiales"): la propia persona y los mismos
// a quienes ella podría pedir una receta (todos sus ancestros, sus tíos y
// sus hermanos), y el admin.
export function puedeEscribirHitos(q: Quien, personaId: string, familia: Familia): boolean {
  if (q.isAdmin) return true;
  if (!q.personaId) return false;
  if (q.personaId === personaId) return true;
  return familia.aQuienPuedePedir(personaId).includes(q.personaId);
}

// Anécdotas y curiosidades de alguien: cualquiera de la familia (cuantos
// más recuerdos, mejor). Borrarlas, solo quien las escribió o el admin
// (ver puedeBorrarRecuerdo).
export function puedeEscribirAnecdotas(q: Quien): boolean {
  return q.isAdmin || !!q.personaId;
}

// Borrar un hito/recuerdo concreto: quien lo escribió, o el admin.
export function puedeBorrarRecuerdo(q: Quien, autorId: string | null): boolean {
  return q.isAdmin || (!!q.personaId && q.personaId === autorId);
}

export type RecetaPermisos = {
  estado: string;
  pedidaPorId: string | null;
  redactorId: string | null;
  destinatarios: string[]; // ids de a quién se pidió
};

// Escribir (empezar, seguir, editar) una receta concreta: aquellos a
// quienes se la pidieron, quien la está escribiendo o la escribió, y el
// admin. Las recetas antiguas pedidas sin destinatario (de antes de poder
// elegir a quién se pide) las puede escribir cualquiera de los 5.
export function puedeEscribirReceta(q: Quien, r: RecetaPermisos): boolean {
  if (q.isAdmin) return true;
  if (!q.personaId) return false;
  if (r.destinatarios.includes(q.personaId)) return true;
  if (r.redactorId === q.personaId) return true;
  return r.destinatarios.length === 0 && !!r.pedidaPorId && q.esNucleo;
}

// Pedir una receta (a sus ancestros, tíos o hermanos) o escribir una nueva sin
// que nadie la pida: cualquiera que esté en la familia.
export function puedePedirRecetas(q: Quien): boolean {
  return q.isAdmin || !!q.personaId;
}

export function puedeEscribirRecetaNueva(q: Quien): boolean {
  return q.isAdmin || !!q.personaId;
}

// Borrar una receta: el admin siempre; quien la pidió, mientras nadie la
// haya empezado; quien escribió una sin que se la pidieran, cuando quiera.
export function puedeBorrarReceta(q: Quien, receta: RecetaPermisos): boolean {
  if (q.isAdmin) return true;
  if (!q.personaId) return false;
  if (receta.estado === "PEDIDA" && q.personaId === receta.pedidaPorId) return true;
  return !receta.pedidaPorId && q.personaId === receta.redactorId;
}

// Fotos del álbum: borrar solo quien la subió o el admin (editar el pie y
// las etiquetas puede cualquiera de la familia).
export function puedeBorrarFoto(q: Quien, subidaPorId: string | null): boolean {
  return q.isAdmin || (!!q.personaId && q.personaId === subidaPorId);
}
