import { describe, expect, it } from "vitest";
import { Familia } from "@/lib/familia";
import {
  puedeBorrarReceta,
  puedeEscribirReceta,
  puedeEscribirRecetaNueva,
  puedeEscribirHitos,
  puedeEscribirAnecdotas,
  puedeBorrarRecuerdo,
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
