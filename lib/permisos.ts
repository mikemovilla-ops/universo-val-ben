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

// Datos de contacto, foto y "sobre mí": el admin y la propia persona.
export function puedeEditarPersona(q: Quien, personaId: string): boolean {
  return q.isAdmin || q.personaId === personaId;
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
