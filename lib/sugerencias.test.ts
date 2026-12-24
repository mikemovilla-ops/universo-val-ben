import { describe, expect, it } from "vitest";
import { minutosParaOtraSugerencia, olvidarSugerencia } from "@/lib/email";

describe("una sugerencia cada 30 minutos", () => {
  it("la primera pasa; la siguiente antes de 30 min dice cuánto falta", () => {
    const r = new Map<string, number>();
    const t0 = 10_000_000;
    expect(minutosParaOtraSugerencia("yo", t0, r)).toBe(0);
    expect(minutosParaOtraSugerencia("yo", t0 + 60_000, r)).toBe(29);
    expect(minutosParaOtraSugerencia("yo", t0 + 29.5 * 60_000, r)).toBe(1);
    expect(minutosParaOtraSugerencia("yo", t0 + 30 * 60_000, r)).toBe(0);
  });

  it("cada persona lleva su cuenta, y si el envío falla se puede reintentar", () => {
    const r = new Map<string, number>();
    expect(minutosParaOtraSugerencia("a", 0, r)).toBe(0);
    expect(minutosParaOtraSugerencia("b", 1, r)).toBe(0);
    olvidarSugerencia("a", r);
    expect(minutosParaOtraSugerencia("a", 2, r)).toBe(0);
  });
});
