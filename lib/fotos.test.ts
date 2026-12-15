import { describe, expect, it } from "vitest";
import { condicionAnio, contarPorAnio, leerFiltroAnio, urlAlbum } from "@/lib/fotos";

const d = (s: string) => new Date(s + "T00:00:00Z");

describe("filtro por año del álbum", () => {
  it("lee el año de la URL", () => {
    expect(leerFiltroAnio("2025")).toBe(2025);
    expect(leerFiltroAnio("sin")).toBe("sin");
    expect(leerFiltroAnio(undefined)).toBeNull();
    expect(leerFiltroAnio("hola")).toBeNull();
    expect(leerFiltroAnio("20")).toBeNull();
  });

  it("condición: del 1 de enero de ese año al 1 de enero del siguiente", () => {
    expect(condicionAnio(2025)).toEqual({ fecha: { gte: d("2025-01-01"), lt: d("2026-01-01") } });
    expect(condicionAnio("sin")).toEqual({ fecha: null });
    expect(condicionAnio(null)).toEqual({});
  });

  it("cuenta fotos por año, del más reciente al más antiguo, y las sin fecha", () => {
    const r = contarPorAnio([d("2025-08-01"), null, d("1995-07-01"), d("2025-12-31"), null, d("2026-01-01")]);
    expect(r.anios).toEqual([
      { anio: 2026, total: 1 },
      { anio: 2025, total: 2 },
      { anio: 1995, total: 1 },
    ]);
    expect(r.sinFecha).toBe(2);
  });

  it("los enlaces conservan persona y año", () => {
    expect(urlAlbum({})).toBe("/album");
    expect(urlAlbum({ persona: "p1", anio: 2025 })).toBe("/album?persona=p1&anio=2025");
    expect(urlAlbum({ anio: "sin", n: 120 })).toBe("/album?anio=sin&n=120");
  });
});
