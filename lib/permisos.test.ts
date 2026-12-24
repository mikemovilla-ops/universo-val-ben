import { describe, expect, it } from "vitest";
import { Familia } from "@/lib/familia";
import {
  puedeBorrarReceta,
  puedeEscribirReceta,
  puedeEscribirRecetaNueva,
  puedeEscribirHitos,
  puedeEscribirAnecdotas,
  puedeBorrarRecuerdo,
  nivelEdicion,
  puedeAnadirPersona,
  puedeAnadirProgenitorDe,
  puedePedirRecetas,
  type Quien,
} from "@/lib/permisos";

// bisabuelo → papa → hijo → nieto (y nieto2, su hermano)
//                  → tioReal (hermano de hijo, tío de nieto) + su pareja
// "tio" no tiene relación de sangre con nadie
const n = (id: string, p1: string | null = null, pareja: string | null = null) => ({
  id,
  nombre: id,
  progenitor1Id: p1,
  progenitor2Id: null,
  parejaId: pareja,
  fechaNacimiento: null,
});
const familia = new Familia([
  n("bisabuelo"),
  n("papa", "bisabuelo"),
  n("hijo", "papa"),
  n("tioReal", "papa", "tiaPolitica"),
  n("tiaPolitica", null, "tioReal"),
  n("nieto", "hijo"),
  n("nieto2", "hijo"),
  n("primo", "tioReal"),
  n("tio"),
]);

// Para no tocar cada test: "PADRE"/"HIJO" = es de los 5; "FAMILIAR" o null = no
const q = (personaId: string | null, rol: "PADRE" | "HIJO" | "FAMILIAR" | null = "FAMILIAR", isAdmin = false): Quien => ({
  personaId,
  esNucleo: rol === "PADRE" || rol === "HIJO",
  isAdmin,
});

describe("puedeEscribirHitos (igual que a quién se le pide una receta)", () => {
  it("uno mismo y todos sus ancestros (también bisabuelos)", () => {
    expect(puedeEscribirHitos(q("nieto"), "nieto", familia)).toBe(true);
    expect(puedeEscribirHitos(q("hijo"), "nieto", familia)).toBe(true);
    expect(puedeEscribirHitos(q("papa"), "nieto", familia)).toBe(true);
    expect(puedeEscribirHitos(q("bisabuelo"), "nieto", familia)).toBe(true);
  });
  it("sus tíos (y sus parejas) y sus hermanos", () => {
    expect(puedeEscribirHitos(q("tioReal"), "nieto", familia)).toBe(true);
    expect(puedeEscribirHitos(q("tiaPolitica"), "nieto", familia)).toBe(true);
    expect(puedeEscribirHitos(q("nieto2"), "nieto", familia)).toBe(true);
  });
  it("otros no (salvo el admin): ni primos, ni sobrinos, ni descendientes, ni gente sin relación", () => {
    expect(puedeEscribirHitos(q("primo"), "nieto", familia)).toBe(false);
    expect(puedeEscribirHitos(q("nieto"), "tioReal", familia)).toBe(false);
    expect(puedeEscribirHitos(q("nieto"), "hijo", familia)).toBe(false);
    expect(puedeEscribirHitos(q("tio"), "nieto", familia)).toBe(false);
    expect(puedeEscribirHitos(q(null, null, true), "hijo", familia)).toBe(true);
  });
});

describe("cada uno, su núcleo", () => {
  it("edita su ficha (propio), la de su pareja y la de sus hijos (familiar)", () => {
    expect(nivelEdicion(q("hijo"), "hijo", familia, true)).toBe("propio");
    expect(nivelEdicion(q("tioReal"), "tiaPolitica", familia, true)).toBe("familiar");
    expect(nivelEdicion(q("hijo"), "nieto", familia, true)).toBe("familiar");
    expect(nivelEdicion(q(null, null, true), "nieto", familia, true)).toBe("admin");
  });
  it("y la de sus padres, abuelos... solo si no tienen cuenta en la app", () => {
    expect(nivelEdicion(q("nieto"), "bisabuelo", familia, false)).toBe("familiar");
    expect(nivelEdicion(q("nieto"), "hijo", familia, false)).toBe("familiar");
    expect(nivelEdicion(q("nieto"), "hijo", familia, true)).toBeNull();
  });
  it("pero no la de sus hermanos, tíos, sobrinos ni nietos", () => {
    expect(nivelEdicion(q("hijo"), "tioReal", familia, false)).toBeNull();
    expect(nivelEdicion(q("nieto"), "nieto2", familia, false)).toBeNull();
    expect(nivelEdicion(q("tioReal"), "nieto", familia, false)).toBeNull();
    expect(nivelEdicion(q("papa"), "nieto", familia, false)).toBeNull();
  });
  it("puede añadir padre/madre a sí mismo y a sus ancestros, si les falta alguno", () => {
    // en el ejemplo cada uno tiene un solo progenitor: hay hueco
    expect(puedeAnadirProgenitorDe(q("nieto"), "nieto", familia)).toBe(true);
    expect(puedeAnadirProgenitorDe(q("nieto"), "hijo", familia)).toBe(true);
    expect(puedeAnadirProgenitorDe(q("nieto"), "bisabuelo", familia)).toBe(true);
    // pero no a su hermano, su tío ni su primo
    expect(puedeAnadirProgenitorDe(q("nieto"), "nieto2", familia)).toBe(false);
    expect(puedeAnadirProgenitorDe(q("nieto"), "tioReal", familia)).toBe(false);
    expect(puedeAnadirProgenitorDe(q("nieto"), "primo", familia)).toBe(false);
    expect(puedeAnadirProgenitorDe(q(null, null, true), "primo", familia)).toBe(true);
  });
  it("con los dos padres ya puestos, nadie (ni el admin)", () => {
    const f2 = new Familia([n("a"), n("b"), { ...n("c", "a"), progenitor2Id: "b" }]);
    expect(puedeAnadirProgenitorDe(q("c"), "c", f2)).toBe(false);
    expect(puedeAnadirProgenitorDe(q(null, null, true), "c", f2)).toBe(false);
  });
  it("puede dar de alta a su pareja (si no tiene) y a sus hijos", () => {
    const sin = { progenitor1Id: null, progenitor2Id: null, parejaId: null };
    // hijo no tiene pareja: puede añadirla
    expect(puedeAnadirPersona(q("hijo"), { ...sin, parejaId: "hijo" }, familia)).toBe(true);
    // tioReal ya tiene pareja: no puede añadir otra
    expect(puedeAnadirPersona(q("tioReal"), { ...sin, parejaId: "tioReal" }, familia)).toBe(false);
    // un hijo suyo, solo o con su pareja como el otro progenitor
    expect(puedeAnadirPersona(q("hijo"), { ...sin, progenitor1Id: "hijo" }, familia)).toBe(true);
    expect(puedeAnadirPersona(q("tioReal"), { ...sin, progenitor1Id: "tioReal", progenitor2Id: "tiaPolitica" }, familia)).toBe(true);
  });
  it("pero no a nadie más", () => {
    const sin = { progenitor1Id: null, progenitor2Id: null, parejaId: null };
    // un hijo con alguien que no es su pareja
    expect(puedeAnadirPersona(q("tioReal"), { ...sin, progenitor1Id: "tioReal", progenitor2Id: "papa" }, familia)).toBe(false);
    // un hijo de otro, la pareja de otro, o alguien suelto
    expect(puedeAnadirPersona(q("hijo"), { ...sin, progenitor1Id: "papa" }, familia)).toBe(false);
    expect(puedeAnadirPersona(q("hijo"), { ...sin, parejaId: "nieto" }, familia)).toBe(false);
    expect(puedeAnadirPersona(q("hijo"), sin, familia)).toBe(false);
    // y sin estar en el árbol, nada (salvo el admin)
    expect(puedeAnadirPersona(q(null), { ...sin, parejaId: null }, familia)).toBe(false);
    expect(puedeAnadirPersona(q(null, null, true), sin, familia)).toBe(true);
  });
});

describe("anécdotas y curiosidades", () => {
  it("las puede añadir cualquiera de la familia en la ficha de cualquiera", () => {
    expect(puedeEscribirAnecdotas(q("primo"))).toBe(true);
    expect(puedeEscribirAnecdotas(q("tio"))).toBe(true);
    expect(puedeEscribirAnecdotas(q(null, null, true))).toBe(true);
    // quien no está en el árbol (y no es admin) no
    expect(puedeEscribirAnecdotas(q(null))).toBe(false);
  });
  it("pero borrarlas, solo quien las escribió o el admin", () => {
    expect(puedeBorrarRecuerdo(q("primo"), "primo")).toBe(true);
    expect(puedeBorrarRecuerdo(q("nieto"), "primo")).toBe(false);
    expect(puedeBorrarRecuerdo(q(null, null, true), "primo")).toBe(true);
  });
});

describe("recetas", () => {
  const pedida = (destinatarios: string[], extra: Partial<{ estado: string; redactorId: string | null }> = {}) => ({
    estado: "PEDIDA",
    pedidaPorId: "nieto",
    redactorId: null,
    destinatarios,
    ...extra,
  });

  it("la escriben a quienes se la pidieron (y nadie más, salvo el admin)", () => {
    const r = pedida(["papa", "hijo"]);
    expect(puedeEscribirReceta(q("papa", "PADRE"), r)).toBe(true);
    expect(puedeEscribirReceta(q("hijo", "HIJO"), r)).toBe(true);
    expect(puedeEscribirReceta(q("tio"), r)).toBe(false);
    // ser "padre" no basta si no se la han pedido a él
    expect(puedeEscribirReceta(q("otroPadre", "PADRE"), r)).toBe(false);
    expect(puedeEscribirReceta(q(null, null, true), r)).toBe(true);
  });

  it("quien la está escribiendo sigue pudiendo", () => {
    expect(puedeEscribirReceta(q("tio"), pedida([], { estado: "EN_CURSO", redactorId: "tio" }))).toBe(true);
  });

  it("recetas antiguas pedidas sin destinatario: las escribe cualquiera de los 5", () => {
    expect(puedeEscribirReceta(q("papa", "PADRE"), pedida([]))).toBe(true);
    expect(puedeEscribirReceta(q("hijo", "HIJO"), pedida([]))).toBe(true);
    expect(puedeEscribirReceta(q("tio"), pedida([]))).toBe(false);
  });

  it("cualquiera de la familia puede pedir o escribir una nueva", () => {
    expect(puedePedirRecetas(q("tio"))).toBe(true);
    expect(puedeEscribirRecetaNueva(q("tio"))).toBe(true);
    expect(puedeEscribirRecetaNueva(q(null))).toBe(false);
  });

  it("borrar: quien la pidió mientras nadie la ha empezado; el autor de una no pedida, siempre", () => {
    expect(puedeBorrarReceta(q("nieto"), pedida(["papa"]))).toBe(true);
    expect(puedeBorrarReceta(q("nieto"), pedida(["papa"], { estado: "EN_CURSO" }))).toBe(false);
    expect(puedeBorrarReceta(q("papa", "PADRE"), pedida(["papa"]))).toBe(false);
    const propia = { estado: "LISTA", pedidaPorId: null, redactorId: "tio", destinatarios: [] };
    expect(puedeBorrarReceta(q("tio"), propia)).toBe(true);
    expect(puedeBorrarReceta(q("papa", "PADRE"), propia)).toBe(false);
  });
});
