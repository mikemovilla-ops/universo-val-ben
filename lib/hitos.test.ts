import { describe, expect, it } from "vitest";
import { leerHito } from "@/lib/hitos";

describe("leerHito", () => {
  it("texto y fecha (año y mes)", () => {
    expect(leerHito({ valor: " en la piscina ", fechaAnio: "1995", fechaMes: "9" }, 2026)).toEqual({
      valor: "en la piscina",
      detalle: null,
      fechaAnio: 1995,
      fechaMes: 9,
    });
  });
  it("vale solo la fecha, o solo el texto", () => {
    expect(leerHito({ fechaAnio: 1995 }, 2026)).toMatchObject({ valor: "", fechaAnio: 1995, fechaMes: null });
    expect(leerHito({ valor: "con 6 años" }, 2026)).toMatchObject({ fechaAnio: null });
  });
  it("sin texto ni fecha, o con un año imposible: error", () => {
    expect(leerHito({}, 2026)).toHaveProperty("error");
    expect(leerHito({ valor: "x", fechaAnio: "3000" }, 2026)).toHaveProperty("error");
  });
  it("el mes solo cuenta si hay año", () => {
    expect(leerHito({ valor: "x", fechaMes: 5 }, 2026)).toMatchObject({ fechaAnio: null, fechaMes: null });
    expect(leerHito({ fechaAnio: 2000, fechaMes: 13 }, 2026)).toMatchObject({ fechaMes: null });
  });
});
