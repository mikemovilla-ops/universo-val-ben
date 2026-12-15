// Relaciones familiares y colocación del árbol, a partir solo de tres
// datos por persona: sus dos progenitores y su pareja. Todo lo demás
// (hermanos, tíos, sobrinos, cuñados...) se deduce de ahí, así que el admin
// solo tiene que rellenar eso al dar de alta a alguien.

export type NodoFamilia = {
  id: string;
  nombre: string;
  progenitor1Id: string | null;
  progenitor2Id: string | null;
  parejaId: string | null;
  fechaNacimiento: Date | null;
};

export type Grupo = { etiqueta: string; ids: string[] };

export function nombreMostrado(p: { nombre: string; apodo?: string | null }): string {
  return p.apodo?.trim() || p.nombre;
}

export function nombreCompleto(p: { nombre: string; apellidos?: string | null }): string {
  return [p.nombre, p.apellidos].filter(Boolean).join(" ");
}

export function iniciales(nombre: string): string {
  return nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}

// Mayor primero; quien no tiene fecha, al final y por nombre.
export function compararPorEdad(a: NodoFamilia, b: NodoFamilia): number {
  const fa = a.fechaNacimiento?.getTime() ?? Infinity;
  const fb = b.fechaNacimiento?.getTime() ?? Infinity;
  if (fa !== fb) return fa - fb;
  return a.nombre.localeCompare(b.nombre, "es");
}

export class Familia {
  private porId = new Map<string, NodoFamilia>();
  private hijosDe = new Map<string, string[]>();

  constructor(nodos: NodoFamilia[]) {
    for (const n of nodos) this.porId.set(n.id, n);
    for (const n of nodos) {
      for (const p of [n.progenitor1Id, n.progenitor2Id]) {
        if (p && this.porId.has(p)) {
          const lista = this.hijosDe.get(p) ?? [];
          lista.push(n.id);
          this.hijosDe.set(p, lista);
        }
      }
    }
  }

  get(id: string): NodoFamilia | undefined {
    return this.porId.get(id);
  }

  todos(): NodoFamilia[] {
    return [...this.porId.values()];
  }

  private ordenar(ids: Iterable<string>, excluir: string[] = []): string[] {
    const set = new Set(ids);
    for (const e of excluir) set.delete(e);
    return [...set]
      .map((id) => this.porId.get(id))
      .filter((n): n is NodoFamilia => !!n)
      .sort(compararPorEdad)
      .map((n) => n.id);
  }

  progenitores(id: string): string[] {
    const n = this.porId.get(id);
    if (!n) return [];
    return [n.progenitor1Id, n.progenitor2Id].filter(
      (p): p is string => !!p && this.porId.has(p)
    );
  }

  pareja(id: string): string | null {
    const p = this.porId.get(id)?.parejaId;
    return p && this.porId.has(p) ? p : null;
  }

  hijos(id: string): string[] {
    return this.ordenar(this.hijosDe.get(id) ?? []);
  }

  // Comparten al menos un progenitor (incluye medio hermanos).
  hermanos(id: string): string[] {
    const res: string[] = [];
    for (const p of this.progenitores(id)) res.push(...(this.hijosDe.get(p) ?? []));
    return this.ordenar(res, [id]);
  }

  abuelos(id: string): string[] {
    return this.ordenar(this.progenitores(id).flatMap((p) => this.progenitores(p)));
  }

  nietos(id: string): string[] {
    return this.ordenar(this.hijos(id).flatMap((h) => this.hijos(h)));
  }

  // Hermanos de los progenitores y sus parejas.
  tios(id: string): string[] {
    const hermanosProg = this.progenitores(id).flatMap((p) => this.hermanos(p));
    const parejas = hermanosProg.map((h) => this.pareja(h)).filter((x): x is string => !!x);
    return this.ordenar([...hermanosProg, ...parejas], this.progenitores(id));
  }

  // Hijos de los hermanos, y de los hermanos de la pareja.
  sobrinos(id: string): string[] {
    const pareja = this.pareja(id);
    const hermanos = [...this.hermanos(id), ...(pareja ? this.hermanos(pareja) : [])];
    return this.ordenar(hermanos.flatMap((h) => this.hijos(h)));
  }

  primos(id: string): string[] {
    const hermanosProg = this.progenitores(id).flatMap((p) => this.hermanos(p));
    return this.ordenar(hermanosProg.flatMap((h) => this.hijos(h)), [id]);
  }

  // Parejas de los hermanos, y hermanos (y sus parejas) de la pareja.
  cunados(id: string): string[] {
    const res: string[] = [];
    for (const h of this.hermanos(id)) {
      const p = this.pareja(h);
      if (p) res.push(p);
    }
    const pareja = this.pareja(id);
    if (pareja) {
      for (const h of this.hermanos(pareja)) {
        res.push(h);
        const p = this.pareja(h);
        if (p) res.push(p);
      }
    }
    return this.ordenar(res, [id]);
  }

  suegros(id: string): string[] {
    const pareja = this.pareja(id);
    return pareja ? this.ordenar(this.progenitores(pareja)) : [];
  }

  yernosNueras(id: string): string[] {
    return this.ordenar(
      this.hijos(id)
        .map((h) => this.pareja(h))
        .filter((x): x is string => !!x)
    );
  }

  // Todas las relaciones con nombre que tiene alguien, en el orden en que se
  // muestran en su ficha. Los grupos vacíos no salen.
  relaciones(id: string): Grupo[] {
    const pareja = this.pareja(id);
    const grupos: Grupo[] = [
      { etiqueta: "Pareja", ids: pareja ? [pareja] : [] },
      { etiqueta: "Padres", ids: this.ordenar(this.progenitores(id)) },
      { etiqueta: "Hijos", ids: this.hijos(id) },
      { etiqueta: "Hermanos", ids: this.hermanos(id) },
      { etiqueta: "Abuelos", ids: this.abuelos(id) },
      { etiqueta: "Nietos", ids: this.nietos(id) },
      { etiqueta: "Tíos", ids: this.tios(id) },
      { etiqueta: "Sobrinos", ids: this.sobrinos(id) },
      { etiqueta: "Primos", ids: this.primos(id) },
      { etiqueta: "Cuñados", ids: this.cunados(id) },
      { etiqueta: "Suegros", ids: this.suegros(id) },
      { etiqueta: "Yernos y nueras", ids: this.yernosNueras(id) },
    ];
    return grupos.filter((g) => g.ids.length > 0);
  }

  // Todos los ancestros: padres, abuelos, bisabuelos... (sin límite de
  // generaciones), de mayor a menor edad.
  ancestros(id: string): string[] {
    const res = new Set<string>();
    const pendientes = [...this.progenitores(id)];
    while (pendientes.length) {
      const p = pendientes.pop()!;
      if (res.has(p) || p === id) continue;
      res.add(p);
      pendientes.push(...this.progenitores(p));
    }
    return this.ordenar(res);
  }

  // Cuántas generaciones hay de `desde` hasta su ancestro `hacia` (1 =
  // padre/madre, 2 = abuelo/a, 3 = bisabuelo/a...), o null si no lo es.
  generacionesHastaAncestro(desde: string, hacia: string): number | null {
    let nivel = [desde];
    const vistos = new Set<string>([desde]);
    for (let n = 1; n <= 12 && nivel.length; n++) {
      const siguiente: string[] = [];
      for (const id of nivel) {
        for (const p of this.progenitores(id)) {
          if (p === hacia) return n;
          if (!vistos.has(p)) {
            vistos.add(p);
            siguiente.push(p);
          }
        }
      }
      nivel = siguiente;
    }
    return null;
  }

  // Qué es `hacia` para `desde`, en palabras ("Abuelo / Abuela",
  // "Cuñado / Cuñada"...). Sin saber si cada uno es hombre o mujer, se
  // ponen las dos formas. null si no hay un parentesco con nombre.
  parentesco(desde: string, hacia: string): string | null {
    if (desde === hacia) return "Eres tú";
    if (this.pareja(desde) === hacia) return "Pareja";

    const arriba = this.generacionesHastaAncestro(desde, hacia);
    const ANCESTROS = ["Padre / Madre", "Abuelo / Abuela", "Bisabuelo / Bisabuela", "Tatarabuelo / Tatarabuela"];
    if (arriba !== null) return ANCESTROS[arriba - 1] ?? "Antepasado / Antepasada";

    const abajo = this.generacionesHastaAncestro(hacia, desde);
    const DESCENDIENTES = ["Hijo / Hija", "Nieto / Nieta", "Bisnieto / Bisnieta", "Tataranieto / Tataranieta"];
    if (abajo !== null) return DESCENDIENTES[abajo - 1] ?? "Descendiente";

    if (this.hermanos(desde).includes(hacia)) return "Hermano / Hermana";
    if (this.tios(desde).includes(hacia)) return "Tío / Tía";
    if (this.sobrinos(desde).includes(hacia)) return "Sobrino / Sobrina";
    if (this.primos(desde).includes(hacia)) return "Primo / Prima";
    if (this.cunados(desde).includes(hacia)) return "Cuñado / Cuñada";
    if (this.suegros(desde).includes(hacia)) return "Suegro / Suegra";
    if (this.yernosNueras(desde).includes(hacia)) return "Yerno / Nuera";

    // Padres de la pareja de un hijo
    const consuegros = this.hijos(desde)
      .map((h) => this.pareja(h))
      .filter((x): x is string => !!x)
      .flatMap((p) => this.progenitores(p));
    if (consuegros.includes(hacia)) return "Consuegro / Consuegra";

    // Abuelos de la pareja, hermanos de los abuelos...
    const pareja = this.pareja(desde);
    if (pareja) {
      const deLaPareja = this.generacionesHastaAncestro(pareja, hacia);
      if (deLaPareja === 2) return "Abuelo / Abuela de tu pareja";
    }
    const hermanosAbuelos = this.abuelos(desde).flatMap((a) => this.hermanos(a));
    if (hermanosAbuelos.includes(hacia)) return "Tío abuelo / Tía abuela";
    const nietosHermanos = this.hermanos(desde).flatMap((h) => this.nietos(h));
    if (nietosHermanos.includes(hacia)) return "Sobrino nieto / Sobrina nieta";

    return null;
  }

  // A quién le puede pedir una receta: a todos sus ancestros (padres,
  // abuelos, bisabuelos...), a sus tíos (hermanos de sus padres y sus
  // parejas) y a sus hermanos. En ese orden, y en cada grupo de mayor a
  // menor.
  aQuienPuedePedir(id: string): string[] {
    const res: string[] = [];
    for (const x of [...this.ancestros(id), ...this.tios(id), ...this.hermanos(id)]) {
      if (x !== id && !res.includes(x)) res.push(x);
    }
    return res;
  }

  // ¿Es `ancestro` progenitor o abuelo de `id`? (para dejarle rellenar
  // hitos y recuerdos de sus hijos y nietos).
  esProgenitorOAbuelo(ancestro: string, id: string): boolean {
    const progs = this.progenitores(id);
    if (progs.includes(ancestro)) return true;
    return progs.some((p) => this.progenitores(p).includes(ancestro));
  }
}

// ---------------------------------------------------------------------------
// Colocación del árbol
// ---------------------------------------------------------------------------
//
// Filas por generación (abuelos arriba, nietos abajo). Cada "unidad" es una
// persona sola o una pareja (van juntas, con el ♥ en medio). Cada unidad
// con todos sus descendientes forma un bloque: primero se colocan los hijos
// (por edad, uno al lado del otro) y luego la unidad de los padres justo
// encima, centrada sobre ellos. Así el ♥ de una pareja queda siempre sobre
// el centro de sus hijos (y sobre el hijo, si solo hay uno).

export const MEDIDAS_ARBOL = {
  anchoNucleo: 112, // ancho de la tarjeta de los 5 (w-28)
  anchoResto: 96, // ancho del resto (w-24)
  separacionPareja: 36, // hueco entre los dos de una pareja (donde va el ♥)
  separacionHermanos: 28, // entre bloques de hermanos
  separacionRaices: 56, // entre árboles sin relación entre sí
  altoFila: 185, // de una generación a la siguiente
};

export type UnidadColocada = {
  ids: string[];
  fila: number;
  x: number;
  ancho: number;
  bajada: number; // x de donde sale la línea a los hijos (el ♥ si es pareja)
};

export type ArbolColocado = {
  personas: { id: string; x: number; fila: number; ancho: number }[];
  unidades: UnidadColocada[]; // para pintar el ♥ entre los de una pareja
  ancho: number;
  numFilas: number;
  // Cada hijo con sus progenitores (que estén en el árbol), para las líneas.
  enlaces: { hijo: string; progenitores: string[] }[];
};

// Generación de cada persona: recorrido en anchura desde el ancla (padres =
// -1, hijos = +1, pareja = misma). Los grupos sin conexión con el ancla se
// recorren aparte, empezando también en 0. Se devuelven ya normalizadas
// (la más alta es la 0).
function generaciones(familia: Familia, nodos: NodoFamilia[], ancla?: string | null): Map<string, number> {
  const gen = new Map<string, number>();
  const ordenInicio = [...nodos].sort(compararPorEdad).map((n) => n.id);
  if (ancla && familia.get(ancla)) {
    ordenInicio.splice(ordenInicio.indexOf(ancla), 1);
    ordenInicio.unshift(ancla);
  }
  for (const inicio of ordenInicio) {
    if (gen.has(inicio)) continue;
    gen.set(inicio, 0);
    const cola = [inicio];
    while (cola.length) {
      const id = cola.shift()!;
      const g = gen.get(id)!;
      const vecinos: [string, number][] = [
        ...familia.progenitores(id).map((p) => [p, g - 1] as [string, number]),
        ...familia.hijos(id).map((h) => [h, g + 1] as [string, number]),
      ];
      const pareja = familia.pareja(id);
      if (pareja) vecinos.push([pareja, g]);
      for (const [v, gv] of vecinos) {
        if (!gen.has(v)) {
          gen.set(v, gv);
          cola.push(v);
        }
      }
    }
  }
  const min = Math.min(0, ...gen.values());
  for (const [id, g] of gen) gen.set(id, g - min);
  return gen;
}

export function colocarArbol(
  nodos: NodoFamilia[],
  ancla?: string | null,
  esNucleo: (id: string) => boolean = () => false
): ArbolColocado {
  const M = MEDIDAS_ARBOL;
  const familia = new Familia(nodos);
  if (nodos.length === 0) return { personas: [], unidades: [], ancho: 0, numFilas: 0, enlaces: [] };
  const gen = generaciones(familia, nodos, ancla);
  const anchoPersona = (id: string) => (esNucleo(id) ? M.anchoNucleo : M.anchoResto);
  const tienePadres = (id: string) => familia.progenitores(id).length > 0;

  // 1) Unidades: cada persona con su pareja (si es de la misma generación).
  // Dentro de la pareja, primero quien es "de sangre" (tiene a sus padres
  // en el árbol); si lo son los dos, el mayor.
  type Unidad = { ids: string[]; fila: number; hijos: Unidad[]; ancho: number; x: number };
  const unidadDe = new Map<string, Unidad>();
  const unidades: Unidad[] = [];
  for (const n of [...nodos].sort(compararPorEdad)) {
    if (unidadDe.has(n.id)) continue;
    const ids = [n.id];
    const pareja = familia.pareja(n.id);
    if (pareja && !unidadDe.has(pareja) && gen.get(pareja) === gen.get(n.id)) ids.push(pareja);
    ids.sort((a, b) => Number(tienePadres(b)) - Number(tienePadres(a)));
    const ancho = ids.reduce((s, id) => s + anchoPersona(id), 0) + (ids.length - 1) * M.separacionPareja;
    const u: Unidad = { ids, fila: gen.get(n.id)!, hijos: [], ancho, x: 0 };
    ids.forEach((id) => unidadDe.set(id, u));
    unidades.push(u);
  }

  // 2) Cada unidad cuelga de la unidad de los padres de su miembro "de
  // sangre" (si los dos tienen padres en el árbol, de los del primero; la
  // otra línea se dibuja igual, aunque cruce). Las que no cuelgan de nadie
  // son raíces.
  const raices: Unidad[] = [];
  const edadUnidad = (u: Unidad) => familia.get(u.ids[0])!;
  for (const u of unidades) {
    const conPadres = u.ids.find((id) => familia.progenitores(id).some((p) => gen.get(p) === u.fila - 1));
    const padre = conPadres ? familia.progenitores(conPadres).find((p) => gen.get(p) === u.fila - 1) : undefined;
    if (padre) unidadDe.get(padre)!.hijos.push(u);
    else raices.push(u);
  }
  for (const u of unidades) u.hijos.sort((a, b) => compararPorEdad(edadUnidad(a), edadUnidad(b)));

  // Distancia desde el borde izquierdo de la unidad hasta donde sale la
  // línea hacia los hijos: el ♥ (hueco entre los dos) en una pareja, el
  // centro de la tarjeta si es una persona sola.
  const desplazamientoBajada = (u: Unidad) =>
    u.ids.length === 2 ? anchoPersona(u.ids[0]) + M.separacionPareja / 2 : u.ancho / 2;

  // Centro (x) de un miembro de una unidad ya colocada.
  const centroDe = (u: Unidad, id: string) => {
    let x = u.x;
    for (const otro of u.ids) {
      if (otro === id) return x + anchoPersona(otro) / 2;
      x += anchoPersona(otro) + M.separacionPareja;
    }
    return u.x + u.ancho / 2;
  };

  const mover = (u: Unidad, d: number) => {
    u.x += d;
    u.hijos.forEach((h) => mover(h, d));
  };

  // 3) Colocar cada bloque (unidad + descendientes) por separado y devolver
  // lo que ocupa: hijos uno al lado del otro, cada uno separado del
  // anterior según lo que ocupe de verdad todo su bloque, y los padres con
  // su punto de bajada (el ♥) justo sobre el centro de los hijos.
  const colocar = (u: Unidad): { min: number; max: number } => {
    if (u.hijos.length === 0) {
      u.x = 0;
      return { min: 0, max: u.ancho };
    }
    let derecha = 0;
    let izquierda = 0;
    u.hijos.forEach((h, i) => {
      const ext = colocar(h);
      const d = i === 0 ? -ext.min : derecha + M.separacionHermanos - ext.min;
      mover(h, d);
      if (i === 0) izquierda = ext.min + d;
      derecha = ext.max + d;
    });
    // Donde llega la línea a cada hijo: la tarjeta del hijo "de sangre"
    // (no el centro de su pareja).
    const llegada = (h: Unidad) => {
      const sangre = h.ids.find((id) => u.ids.some((p) => familia.progenitores(id).includes(p))) ?? h.ids[0];
      return centroDe(h, sangre);
    };
    const centro = (llegada(u.hijos[0]) + llegada(u.hijos[u.hijos.length - 1])) / 2;
    u.x = centro - desplazamientoBajada(u);
    return { min: Math.min(izquierda, u.x), max: Math.max(derecha, u.x + u.ancho) };
  };

  // Raíces: primero las de arriba (y por edad), una al lado de la otra.
  raices.sort((a, b) => a.fila - b.fila || compararPorEdad(edadUnidad(a), edadUnidad(b)));
  let x = 0;
  for (const r of raices) {
    const ext = colocar(r);
    mover(r, x - ext.min);
    x += ext.max - ext.min + M.separacionRaices;
  }

  // 5) Si un padre quedó más a la izquierda que el borde (hijos estrechos y
  // padres anchos), se desplaza todo para que nada quede en negativo.
  const minX = Math.min(...unidades.map((u) => u.x));
  if (minX < 0) unidades.forEach((u) => (u.x -= minX));

  const personas: ArbolColocado["personas"] = [];
  for (const u of unidades) {
    let px = u.x;
    for (const id of u.ids) {
      personas.push({ id, x: px, fila: u.fila, ancho: anchoPersona(id) });
      px += anchoPersona(id) + M.separacionPareja;
    }
  }
  const ancho = Math.max(...unidades.map((u) => u.x + u.ancho));
  const numFilas = Math.max(...unidades.map((u) => u.fila)) + 1;
  const enlaces = nodos
    .map((n) => ({ hijo: n.id, progenitores: familia.progenitores(n.id) }))
    .filter((e) => e.progenitores.length > 0);

  return {
    personas,
    unidades: unidades.map((u) => ({ ids: u.ids, fila: u.fila, x: u.x, ancho: u.ancho, bajada: u.x + desplazamientoBajada(u) })),
    ancho,
    numFilas,
    enlaces,
  };
}

