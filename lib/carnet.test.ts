import { describe, expect, it } from "vitest";
import { aMRZ, lineasMRZ, numeroCarnet } from "@/lib/carnet";

describe("carnet", () => {
  it("aMRZ quita tildes y cambia espacios por <", () => {
    expect(aMRZ("Miguel Ángel")).toBe("MIGUEL<ANGEL");
    expect(aMRZ("Muñoz-López")).toBe("MUNOZ<LOPEZ");
  });

  it("líneas de 30 caracteres con nombre, apellidos y fecha", () => {
    const [l1, l2] = lineasMRZ({
      nombre: "Miguel Ángel",
      apellidos: "Valdunquillo Lozano",
      fechaNacimiento: new Date("1958-03-07T00:00:00Z"),
      esNucleo: true,
    });
    expect(l1).toHaveLength(30);
    expect(l1.startsWith("IDVALBEN<<VALDUNQUILLO<LOZANO<")).toBe(true);
    expect(l2).toBe("580307<ESP<NUCLEO<<<<<<<<<<<<<");
  });

  it("sin apellidos ni fecha", () => {
    const [l1, l2] = lineasMRZ({ nombre: "Ana", apellidos: null, fechaNacimiento: null, esNucleo: false });
    expect(l1).toBe("IDVALBEN<<ANA<<<<<<<<<<<<<<<<<");
    expect(l2.startsWith("<<<<<<<ESP<FAMILIA")).toBe(true);
  });

  it("número de documento estable", () => {
    expect(numeroCarnet("ckx123abcde", new Date("1990-01-01T00:00:00Z"))).toBe("VB-1990-ABCDE");
    expect(numeroCarnet("ckx123abcde", null)).toBe("VB-0000-ABCDE");
  });
});
