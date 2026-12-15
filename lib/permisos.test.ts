import { describe, expect, it } from "vitest";
import { Familia } from "@/lib/familia";
import {
  puedeBorrarReceta,
  puedeEscribirReceta,
  puedeEscribirRecetaNueva,
  puedeEscribirRecuerdos,
  puedePedirRecetas,
  type Quien,
} from "@/lib/permisos";

const familia = new Familia([
  { id: "papa", nombre: "papa", progenitor1Id: null, progenitor2Id: null, parejaId: null, fechaNacimiento: null },
  { id: "hijo", nombre: "hijo", progenitor1Id: "papa", progenitor2Id: null, parejaId: null, fechaNacimiento: null },
  { id: "nieto", nombre: "nieto", progenitor1Id: "hijo", progenitor2Id: null, parejaId: null, fechaNacimiento: null },
  { id: "tio", nombre: "tio", progenitor1Id: null, progenitor2Id: null, parejaId: null, fechaNacimiento: null },
]);

const q = (personaId: string | null, rol: Quien["rol"] = "FAMILIAR", isAdmin = false): Quien => ({
  personaId,
  rol,
  isAdmin,
});

describe("puedeEscribirRecuerdos", () => {
  it("uno mismo, sus padres y sus abuelos sí", () => {
    expect(puedeEscribirRecuerdos(q("nieto"), "nieto", familia)).toBe(true);
    expect(puedeEscribirRecuerdos(q("hijo"), "nieto", familia)).toBe(true);
    expect(puedeEscribirRecuerdos(q("papa"), "nieto", familia)).toBe(true);
  });
  it("otros no (salvo el admin)", () => {
    expect(puedeEscribirRecuerdos(q("tio"), "nieto", familia)).toBe(false);
    expect(puedeEscribirRecuerdos(q("nieto"), "hijo", familia)).toBe(false);
    expect(puedeEscribirRecuerdos(q(null, null, true), "hijo", familia)).toBe(true);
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

  it("recetas antiguas pedidas sin destinatario: las escriben los padres", () => {
    expect(puedeEscribirReceta(q("papa", "PADRE"), pedida([]))).toBe(true);
    expect(puedeEscribirReceta(q("hijo", "HIJO"), pedida([]))).toBe(false);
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
