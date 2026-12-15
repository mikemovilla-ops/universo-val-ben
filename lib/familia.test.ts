import { describe, expect, it } from "vitest";
import { colocarArbol, Familia, type NodoFamilia } from "@/lib/familia";

// Familia de ejemplo:
//   abuelo + abuela            otroAbuelo
//        |                         |
//      papa  +  mama  (mama es hija de otroAbuelo)
//        |
//   hijo1 (+ cunada), hijo2, hija3 (+ cunado)
//     |                         |
//   sobrino1                 sobrina2
function n(
  id: string,
  nac: string,
  p1: string | null = null,
  p2: string | null = null,
  pareja: string | null = null
): NodoFamilia {
  return {
    id,
    nombre: id,
    progenitor1Id: p1,
    progenitor2Id: p2,
    parejaId: pareja,
    fechaNacimiento: new Date(nac + "T00:00:00Z"),
  };
}

const nodos: NodoFamilia[] = [
  n("abuelo", "1930-01-01", null, null, "abuela"),
  n("abuela", "1932-01-01", null, null, "abuelo"),
  n("otroAbuelo", "1931-01-01"),
  n("papa", "1958-01-01", "abuelo", "abuela", "mama"),
  n("mama", "1960-01-01", "otroAbuelo", null, "papa"),
  n("tia", "1962-01-01", "abuelo", "abuela"),
  n("hijo1", "1985-01-01", "papa", "mama", "cunada"),
  n("hijo2", "1988-01-01", "papa", "mama"),
  n("hija3", "1990-01-01", "papa", "mama", "cunado"),
  n("cunada", "1986-01-01", null, null, "hijo1"),
  n("cunado", "1989-01-01", null, null, "hija3"),
  n("sobrino1", "2015-01-01", "hijo1", "cunada"),
  n("sobrina2", "2018-01-01", "hija3", "cunado"),
];

const f = new Familia(nodos);

describe("Familia: relaciones", () => {
  it("hijos y hermanos, ordenados por edad", () => {
    expect(f.hijos("papa")).toEqual(["hijo1", "hijo2", "hija3"]);
    expect(f.hermanos("hijo2")).toEqual(["hijo1", "hija3"]);
  });
  it("abuelos y nietos", () => {
    expect(f.abuelos("hijo1")).toEqual(["abuelo", "otroAbuelo", "abuela"]);
    expect(f.nietos("papa")).toEqual(["sobrino1", "sobrina2"]);
  });
  it("tíos, sobrinos y primos", () => {
    expect(f.tios("hijo1")).toEqual(["tia"]);
    expect(f.sobrinos("hijo2")).toEqual(["sobrino1", "sobrina2"]);
    // La cuñada también tiene como sobrina a la hija de su cuñada
    expect(f.sobrinos("cunada")).toEqual(["sobrina2"]);
    expect(f.primos("sobrino1")).toEqual(["sobrina2"]);
  });
  it("cuñados en las dos direcciones", () => {
    expect(f.cunados("hijo2")).toEqual(["cunada", "cunado"]);
    expect(f.cunados("cunada")).toEqual(["hijo2", "cunado", "hija3"]);
  });
  it("suegros y yernos/nueras", () => {
    expect(f.suegros("cunada")).toEqual(["papa", "mama"]);
    expect(f.yernosNueras("mama")).toEqual(["cunada", "cunado"]);
  });
  it("relaciones() omite los grupos vacíos", () => {
    const etiquetas = f.relaciones("abuelo").map((g) => g.etiqueta);
    // mamá (pareja de su hijo papá) es su nuera
    expect(etiquetas).toEqual(["Pareja", "Hijos", "Nietos", "Yernos y nueras"]);
  });
  it("ancestros: padres, abuelos, bisabuelos...", () => {
    // sus padres (hijo1 y la cuñada), sus abuelos y sus bisabuelos, por edad
    expect(f.ancestros("sobrino1")).toEqual(["abuelo", "otroAbuelo", "abuela", "papa", "mama", "hijo1", "cunada"]);
    expect(f.ancestros("abuelo")).toEqual([]);
  });

  it("parentesco visto desde quien mira la ficha", () => {
    // Tú (hijo2) mirando a tu madre, y tu sobrino mirándola a ella
    expect(f.parentesco("hijo2", "mama")).toBe("Padre / Madre");
    expect(f.parentesco("sobrino1", "mama")).toBe("Abuelo / Abuela");
    expect(f.parentesco("sobrino1", "abuelo")).toBe("Bisabuelo / Bisabuela");
    expect(f.parentesco("mama", "sobrino1")).toBe("Nieto / Nieta");
    expect(f.parentesco("abuelo", "sobrino1")).toBe("Bisnieto / Bisnieta");
    expect(f.parentesco("hijo2", "hija3")).toBe("Hermano / Hermana");
    expect(f.parentesco("hijo2", "sobrino1")).toBe("Sobrino / Sobrina");
    expect(f.parentesco("sobrino1", "hijo2")).toBe("Tío / Tía");
    expect(f.parentesco("sobrino1", "sobrina2")).toBe("Primo / Prima");
    expect(f.parentesco("hijo2", "cunada")).toBe("Cuñado / Cuñada");
    expect(f.parentesco("cunada", "papa")).toBe("Suegro / Suegra");
    expect(f.parentesco("papa", "cunada")).toBe("Yerno / Nuera");
    expect(f.parentesco("hijo1", "cunada")).toBe("Pareja");
    expect(f.parentesco("hijo1", "hijo1")).toBe("Eres tú");
    // el abuelo de la pareja
    expect(f.parentesco("cunado", "otroAbuelo")).toBe("Abuelo / Abuela de tu pareja");
    // los padres de mamá y los de papá son consuegros
    expect(f.parentesco("otroAbuelo", "abuela")).toBe("Consuegro / Consuegra");
    // alguien que no está en el árbol: sin parentesco
    expect(f.parentesco("hijo1", "desconocido")).toBe(null);
  });

  it("a quién se le puede pedir una receta: ancestros, tíos y hermanos", () => {
    // hijo2: sus abuelos y padres, su tía, y sus hermanos (no la cuñada ni los sobrinos)
    expect(f.aQuienPuedePedir("hijo2")).toEqual(["abuelo", "otroAbuelo", "abuela", "papa", "mama", "tia", "hijo1", "hija3"]);
    // la cuñada no tiene padres ni hermanos en el árbol
    expect(f.aQuienPuedePedir("cunada")).toEqual([]);
    // sobrino1: padres, abuelos y bisabuelos, y también sus tíos (hijo2,
    // hija3 y la pareja de hija3), pero no su prima
    const s = f.aQuienPuedePedir("sobrino1");
    expect(s).toContain("abuela");
    expect(s).toContain("hijo2");
    expect(s).toContain("hija3");
    expect(s).toContain("cunado");
    expect(s).not.toContain("sobrina2");
  });

  it("progenitores y abuelos pueden escribir recuerdos de hijos y nietos", () => {
    expect(f.esProgenitorOAbuelo("papa", "hijo1")).toBe(true);
    expect(f.esProgenitorOAbuelo("abuela", "hija3")).toBe(true);
    expect(f.esProgenitorOAbuelo("hijo1", "papa")).toBe(false);
    expect(f.esProgenitorOAbuelo("cunada", "hijo2")).toBe(false);
  });
});

describe("colocarArbol", () => {
  const arbol = colocarArbol(nodos, "hijo1");
  const pos = new Map(arbol.personas.map((p) => [p.id, p]));
  const centro = (id: string) => pos.get(id)!.x + pos.get(id)!.ancho / 2;
  const unidadDe = (id: string) => arbol.unidades.find((u) => u.ids.includes(id))!;
  // Donde sale la línea hacia los hijos (el ♥ de una pareja)
  const centroUnidad = (id: string) => unidadDe(id).bajada;

  it("una fila por generación, de mayores a pequeños", () => {
    expect(arbol.numFilas).toBe(4);
    expect(pos.get("abuelo")!.fila).toBe(0);
    expect(pos.get("papa")!.fila).toBe(1);
    expect(pos.get("hijo2")!.fila).toBe(2);
    expect(pos.get("sobrino1")!.fila).toBe(3);
  });

  it("las parejas van juntas en la misma unidad", () => {
    expect(unidadDe("papa").ids).toEqual(["papa", "mama"]);
    expect(unidadDe("hijo1").ids).toEqual(["hijo1", "cunada"]);
  });

  it("los hermanos salen por edad, de izquierda a derecha", () => {
    expect(centro("hijo1")).toBeLessThan(centro("hijo2"));
    expect(centro("hijo2")).toBeLessThan(centro("hija3"));
  });

  it("una pareja con un solo hijo queda justo encima de él", () => {
    // hijo1 + cuñada tienen un hijo: sobrino1
    expect(centroUnidad("hijo1")).toBeCloseTo(centro("sobrino1"));
    expect(centroUnidad("hija3")).toBeCloseTo(centro("sobrina2"));
  });

  it("los padres quedan centrados sobre sus hijos", () => {
    expect(centroUnidad("papa")).toBeCloseTo((centro("hijo1") + centro("hija3")) / 2);
  });

  it("dos hijos quedan a ambos lados del centro de sus padres", () => {
    const familia2 = [
      ...nodos,
      { id: "sobrino3", nombre: "sobrino3", progenitor1Id: "hijo1", progenitor2Id: "cunada", parejaId: null, fechaNacimiento: new Date("2017-01-01T00:00:00Z") },
    ];
    const a = colocarArbol(familia2, "hijo1");
    const p = new Map(a.personas.map((x) => [x.id, x.x + x.ancho / 2]));
    const u = a.unidades.find((x) => x.ids.includes("hijo1"))!;
    expect(u.bajada).toBeCloseTo((p.get("sobrino1")! + p.get("sobrino3")!) / 2);
  });

  it("con tarjetas de distinto ancho (uno de los 5 y su pareja), el ♥ sigue sobre el hijo", () => {
    const a = colocarArbol(nodos, "hijo1", (id) => ["papa", "mama", "hijo1", "hijo2", "hija3"].includes(id));
    const p = new Map(a.personas.map((x) => [x.id, x]));
    const u = a.unidades.find((x) => x.ids.includes("hija3"))!;
    const hija = p.get("hija3")!;
    // el ♥ está justo en el hueco entre los dos
    expect(u.bajada).toBeCloseTo(hija.x + hija.ancho + 18);
    const s = p.get("sobrina2")!;
    expect(u.bajada).toBeCloseTo(s.x + s.ancho / 2);
  });

  it("nadie se solapa con nadie en la misma fila", () => {
    for (let f = 0; f < arbol.numFilas; f++) {
      const fila = arbol.personas.filter((p) => p.fila === f).sort((a, b) => a.x - b.x);
      for (let i = 1; i < fila.length; i++) {
        expect(fila[i].x).toBeGreaterThanOrEqual(fila[i - 1].x + fila[i - 1].ancho);
      }
    }
  });

  it("enlaces de cada hijo con sus progenitores", () => {
    expect(arbol.enlaces).toContainEqual({ hijo: "sobrino1", progenitores: ["hijo1", "cunada"] });
    expect(arbol.enlaces.find((e) => e.hijo === "abuelo")).toBeUndefined();
  });

  it("árbol vacío", () => {
    expect(colocarArbol([])).toEqual({ personas: [], unidades: [], ancho: 0, numFilas: 0, enlaces: [] });
  });
});
