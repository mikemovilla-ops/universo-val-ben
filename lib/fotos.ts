import { deYMD } from "@/lib/fechas";

// ---------------------------------------------------------------------------
// Filtro por año del álbum
// ---------------------------------------------------------------------------

// Valor del filtro de año: un año ("2025"), "sin" (fotos sin fecha) o nada.
export type FiltroAnio = number | "sin" | null;

export function leerFiltroAnio(valor: string | undefined): FiltroAnio {
  if (valor === "sin") return "sin";
  const n = Number(valor);
  return Number.isInteger(n) && n >= 1800 && n <= 2200 ? n : null;
}

// Condición sobre `fecha` para ese filtro (las fechas de las fotos se
// guardan a medianoche UTC, así que el año va de 1 de enero a 1 de enero).
export function condicionAnio(f: FiltroAnio) {
  if (f === null) return {};
  if (f === "sin") return { fecha: null };
  return { fecha: { gte: new Date(Date.UTC(f, 0, 1)), lt: new Date(Date.UTC(f + 1, 0, 1)) } };
}

// Cuántas fotos hay de cada año (del más reciente al más antiguo) y cuántas
// sin fecha, para la fila de años.
export function contarPorAnio(fechas: (Date | null)[]): { anios: { anio: number; total: number }[]; sinFecha: number } {
  const cuenta = new Map<number, number>();
  let sinFecha = 0;
  for (const f of fechas) {
    if (!f) {
      sinFecha++;
      continue;
    }
    const a = f.getUTCFullYear();
    cuenta.set(a, (cuenta.get(a) ?? 0) + 1);
  }
  const anios = [...cuenta.entries()].map(([anio, total]) => ({ anio, total })).sort((a, b) => b.anio - a.anio);
  return { anios, sinFecha };
}

// Enlace al álbum conservando los filtros que no se cambian (persona, año).
export function urlAlbum(p: { persona?: string | null; anio?: FiltroAnio; n?: number }): string {
  const q = new URLSearchParams();
  if (p.persona) q.set("persona", p.persona);
  if (p.anio !== null && p.anio !== undefined) q.set("anio", String(p.anio));
  if (p.n) q.set("n", String(p.n));
  const s = q.toString();
  return s ? `/album?${s}` : "/album";
}

// Pie, lugar, fecha y personas etiquetadas de una foto del álbum, tal como
// los manda el formulario (subir o editar).
export function leerDatosFoto(body: Record<string, unknown>, idsValidos: Set<string>) {
  const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) || null : null);
  const personas = Array.isArray(body.personas)
    ? [...new Set(body.personas.filter((p): p is string => typeof p === "string" && idsValidos.has(p)))]
    : [];
  return {
    pie: texto(body.pie, 500),
    lugar: texto(body.lugar, 150),
    fecha: deYMD(typeof body.fecha === "string" ? body.fecha : null),
    personas,
  };
}
