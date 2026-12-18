"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { iniciales, MEDIDAS_ARBOL as M, type ArbolColocado } from "@/lib/familia";

export type TarjetaArbol = {
  id: string;
  nombre: string;
  fotoUrl: string | null;
  esNucleo: boolean;
  cumpleHoy: boolean;
  fallecido: boolean;
  casado: boolean; // casado/a con su pareja: anillos en vez de ♥
};

// Dos anillos dorados entrelazados (para las parejas casadas), dentro de un
// medallón burdeos con borde blanco: el dorado sobre el fondo crema del
// árbol casi no se veía. El anillo izquierdo pasa por encima del derecho
// arriba y por debajo abajo: se dibujan los dos enteros y luego se repinta
// el trocito de arriba del izquierdo.
export const LADO_ANILLOS = 40;
function Anillos() {
  return (
    <span
      className="flex items-center justify-center rounded-full bg-burdeos shadow-md shadow-black/30 ring-2 ring-white"
      style={{ width: LADO_ANILLOS, height: LADO_ANILLOS }}
    >
      <svg viewBox="0 0 32 26" width={28} height={23} aria-hidden>
        <defs>
          <linearGradient id="oro-anillos" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFF1A8" />
            <stop offset="45%" stopColor="#F2C94C" />
            <stop offset="100%" stopColor="#C9971C" />
          </linearGradient>
        </defs>
        <g fill="none" stroke="url(#oro-anillos)" strokeWidth={3.4} strokeLinecap="round">
          <circle cx="11" cy="13" r="8.5" />
          <circle cx="21" cy="13" r="8.5" />
          <path d="M13.2 4.79 A8.5 8.5 0 0 1 17.96 8.12" />
        </g>
        {/* brillo de la piedra */}
        <path d="M21 2.2 l1.4 1.8 -1.4 1.8 -1.4 -1.8 z" fill="#FFFFFF" />
      </svg>
    </span>
  );
}

const BURDEOS = "#7F0A1E";

// Silueta de un árbol (tronco, ramas y copa de hojas) que va de fondo,
// estirada a todo el panel. Muy suave, para que no compita con las fotos.
function SiluetaArbol() {
  // Copa: muchos círculos solapados, repartidos con una semilla fija para
  // que siempre salga igual.
  const hojas: { x: number; y: number; r: number }[] = [];
  let s = 7;
  const azar = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  // Muchas hojas muy transparentes: al solaparse forman una copa con más
  // densidad en el centro y bordes suaves, en vez de "burbujas" sueltas.
  for (let i = 0; i < 220; i++) {
    const ang = azar() * Math.PI * 2;
    const dist = Math.pow(azar(), 0.7);
    hojas.push({ x: 500 + Math.cos(ang) * dist * 480, y: 380 + Math.sin(ang) * dist * 320, r: 22 + azar() * 26 });
  }
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute inset-0 h-full w-full"
      viewBox="0 0 1000 1000"
      preserveAspectRatio="none"
    >
      <g fill="#7D8A35" fillOpacity={0.045}>
        {hojas.map((h, i) => (
          <circle key={i} cx={h.x} cy={h.y} r={h.r} />
        ))}
      </g>
      <g fill="none" stroke="#6B5B2E" strokeOpacity={0.14} strokeLinecap="round">
        <path d="M500 1000 C 480 850 520 700 500 560" strokeWidth={70} />
        <path d="M500 640 C 420 560 330 520 220 470" strokeWidth={26} />
        <path d="M500 620 C 590 540 680 500 790 450" strokeWidth={26} />
        <path d="M500 580 C 480 470 470 380 430 260" strokeWidth={20} />
        <path d="M505 590 C 540 480 580 390 620 250" strokeWidth={20} />
        <path d="M220 470 C 170 420 140 380 110 320" strokeWidth={12} />
        <path d="M790 450 C 840 400 870 360 900 300" strokeWidth={12} />
      </g>
    </svg>
  );
}

// Retrato redondo con doble marco (blanco por dentro, de color por fuera).
function Retrato({ p }: { p: TarjetaArbol }) {
  const lado = p.esNucleo ? 84 : 64;
  return (
    <span
      data-retrato
      className={`relative block rounded-full bg-white p-[3px] shadow-md shadow-black/20 ${
        p.esNucleo ? "ring-4 ring-burdeos" : "ring-[3px] ring-miel"
      }`}
      style={{ width: lado, height: lado }}
    >
      {p.fotoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={p.fotoUrl}
          alt={p.nombre}
          loading="lazy"
          className={`h-full w-full rounded-full object-cover ${p.fallecido ? "grayscale" : ""}`}
        />
      ) : (
        <span
          className="flex h-full w-full items-center justify-center rounded-full bg-[#F3E2C4] font-display font-semibold text-burdeos/70"
          style={{ fontSize: lado * 0.34 }}
        >
          {iniciales(p.nombre)}
        </span>
      )}
      {p.cumpleHoy && (
        <span className="absolute -right-2 -top-2 rounded-full bg-white px-1 text-lg leading-tight shadow" title="¡Hoy es su cumpleaños!">
          🎂
        </span>
      )}
    </span>
  );
}

// Cinta con el nombre, con las puntas recortadas en forma de lazo.
function Cinta({ texto, nucleo }: { texto: string; nucleo: boolean }) {
  return (
    <span
      className={`block max-w-full break-words px-4 py-[3px] text-center text-[12px] font-semibold leading-tight text-crema shadow-sm ${
        nucleo ? "bg-burdeos" : "bg-[#5E6B22]"
      }`}
      style={{ clipPath: "polygon(0 0, 100% 0, 92% 50%, 100% 100%, 0 100%, 8% 50%)" }}
      title={texto}
    >
      {texto}
    </span>
  );
}

// Árbol genealógico: una fila por generación sobre la silueta de un árbol,
// con una cinta de título arriba ("Universo Val-Ben", el nombre de la app). Cada persona es un retrato redondo con su
// nombre en una cinta; las parejas van juntas con un ♥ y de cada pareja
// salen líneas rectas hasta sus hijos. Las líneas se dibujan en un SVG
// encima midiendo dónde ha quedado cada retrato (el reparto en filas lo
// hace el navegador con flexbox, así que funciona igual en móvil y en
// escritorio). En móvil, si no cabe, se desliza de lado.
export default function ArbolFamiliar({
  personas,
  arbol,
}: {
  personas: TarjetaArbol[];
  arbol: ArbolColocado;
}) {
  const porId = new Map(personas.map((p) => [p.id, p]));
  const posPorId = new Map(arbol.personas.map((p) => [p.id, p]));
  const scrollRef = useRef<HTMLDivElement>(null);
  const contRef = useRef<HTMLDivElement>(null);
  const tarjetas = useRef(new Map<string, HTMLElement>());
  const [lineas, setLineas] = useState<string[]>([]);
  const [tam, setTam] = useState({ w: 0, h: 0 });
  const [desborda, setDesborda] = useState(false);

  const calcular = useCallback(() => {
    const cont = contRef.current;
    if (!cont) return;
    const base = cont.getBoundingClientRect();
    const caja = (id: string) => {
      const el = tarjetas.current.get(id);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const ret = (el.querySelector("[data-retrato]") as HTMLElement | null)?.getBoundingClientRect() ?? r;
      return {
        x: ret.left - base.left + ret.width / 2,
        izquierda: r.left - base.left,
        derecha: r.right - base.left,
        centroRetrato: ret.top - base.top + ret.height / 2,
        top: r.top - base.top,
        bottom: r.bottom - base.top,
      };
    };

    // Hermanos de los mismos padres comparten una barra horizontal.
    const grupos = new Map<string, string[]>();
    for (const e of arbol.enlaces) {
      const clave = [...e.progenitores].sort().join("|");
      grupos.set(clave, [...(grupos.get(clave) ?? []), e.hijo]);
    }

    const d: string[] = [];
    let i = 0;
    for (const [clave, hijos] of grupos) {
      const ps = clave.split("|").map(caja).filter((c): c is NonNullable<typeof c> => !!c);
      const hs = hijos.map(caja).filter((c): c is NonNullable<typeof c> => !!c);
      if (!ps.length || !hs.length) continue;
      // Pareja: justo en el hueco entre las dos tarjetas (donde está el ♥).
      const orden = [...ps].sort((a, b) => a.izquierda - b.izquierda);
      const x0 = ps.length > 1 ? (orden[0].derecha + orden[1].izquierda) / 2 : ps[0].x;
      // Pareja: la línea sale del ♥, entre los dos retratos. Uno solo: de
      // debajo de su cinta.
      const y0 = ps.length > 1 ? Math.max(...ps.map((p) => p.centroRetrato)) + 14 : Math.max(...ps.map((p) => p.bottom));
      const yHijos = Math.min(...hs.map((h) => h.top));
      const yBarra = yHijos - 20 - (i++ % 3) * 6; // pequeño desfase si coinciden varias barras
      const xs = [x0, ...hs.map((h) => h.x)];
      d.push(`M${x0},${y0} V${yBarra}`);
      d.push(`M${Math.min(...xs)},${yBarra} H${Math.max(...xs)}`);
      for (const h of hs) d.push(`M${h.x},${yBarra} V${h.top}`);
    }
    setLineas(d);
    setTam({ w: cont.scrollWidth, h: cont.scrollHeight });
    const scroll = scrollRef.current;
    setDesborda(!!scroll && scroll.scrollWidth > scroll.clientWidth + 4);
  }, [arbol]);

  useLayoutEffect(() => {
    calcular();
    const ro = new ResizeObserver(calcular);
    if (contRef.current) ro.observe(contRef.current);
    window.addEventListener("resize", calcular);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", calcular);
    };
  }, [calcular]);

  // En móvil, empezar con los "5" a la vista en vez de en la esquina.
  // Se centra en el conjunto de los 5 (el punto medio entre el más a la
  // izquierda y el más a la derecha).
  useEffect(() => {
    const scroll = scrollRef.current;
    if (!scroll || scroll.scrollWidth <= scroll.clientWidth) return;
    const base = scroll.getBoundingClientRect();
    const centros = personas
      .filter((p) => p.esNucleo)
      .map((p) => tarjetas.current.get(p.id)?.getBoundingClientRect())
      .filter((r): r is DOMRect => !!r)
      .map((r) => r.left - base.left + scroll.scrollLeft + r.width / 2);
    if (!centros.length) return;
    const medio = (Math.min(...centros) + Math.max(...centros)) / 2;
    scroll.scrollLeft = medio - scroll.clientWidth / 2;
  }, [personas]);

  return (
    <div
      className="relative overflow-hidden rounded-3xl shadow-xl shadow-black/40 ring-1 ring-black/20"
      style={{ background: "radial-gradient(ellipse at 50% 30%, #FFF8EA 0%, #F6E8CC 55%, #EAD3AE 100%)" }}
    >
      {/* Cinta de título: fuera de la zona que se desliza, para que en el
          móvil se vea siempre entera y centrada */}
      <div className="relative z-10 flex justify-center pt-5 pb-2">
        <div className="relative">
          <span
            aria-hidden
            className="absolute -left-7 top-2 h-9 w-12 bg-[#5B0715]"
            style={{ clipPath: "polygon(0 0, 100% 0, 100% 100%, 0 100%, 30% 50%)" }}
          />
          <span
            aria-hidden
            className="absolute -right-7 top-2 h-9 w-12 bg-[#5B0715]"
            style={{ clipPath: "polygon(0 0, 100% 0, 70% 50%, 100% 100%, 0 100%)" }}
          />
          <p className="relative rounded-md bg-burdeos px-6 py-1.5 font-display text-lg font-semibold tracking-wide text-crema shadow-md">
            ✦ Universo Val-Ben ✦
          </p>
        </div>
      </div>
      {desborda && (
        <p className="relative z-10 text-center text-xs text-burdeos/60">↔ Desliza para ver a todos</p>
      )}

      <div ref={scrollRef} className="overflow-x-auto">
        <div ref={contRef} className="relative mx-auto w-max min-w-full px-6 pb-8 pt-6">
          <SiluetaArbol />

          <svg className="pointer-events-none absolute inset-0" width={tam.w} height={tam.h} aria-hidden>
            {lineas.map((d, i) => (
              <path
                key={i}
                d={d}
                fill="none"
                stroke={BURDEOS}
                strokeOpacity={0.55}
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
          </svg>

          {/* Cada persona en la posición exacta que calcula colocarArbol
              (padres centrados sobre sus hijos) */}
          <div
            className="relative mx-auto"
            style={{ width: arbol.ancho, height: Math.max(0, arbol.numFilas * M.altoFila - 45) }}
          >
            {arbol.unidades
              .filter((u) => u.ids.length === 2)
              .map((u) => {
                const primera = posPorId.get(u.ids[0])!;
                const lado = u.ids.some((id) => porId.get(id)?.esNucleo) ? 84 : 64;
                const casados = u.ids.some((id) => porId.get(id)?.casado);
                return (
                  <span
                    key={u.ids.join("-")}
                    aria-hidden
                    title={casados ? "Casados" : "Pareja"}
                    className="absolute -translate-x-1/2 select-none text-3xl leading-none text-burdeos drop-shadow"
                    style={{
                      left: primera.x + primera.ancho + M.separacionPareja / 2,
                      // centrado a la altura del centro de las fotos (el ♥ mide ~30 px)
                      top: u.fila * M.altoFila + lado / 2 - (casados ? LADO_ANILLOS / 2 : 15),
                    }}
                  >
                    {casados ? <Anillos /> : "♥"}
                  </span>
                );
              })}
            {arbol.personas.map((pos) => {
              const p = porId.get(pos.id);
              if (!p) return null;
              return (
                <Link
                  key={pos.id}
                  href={`/familia/${pos.id}`}
                  ref={(el) => {
                    if (el) tarjetas.current.set(pos.id, el);
                    else tarjetas.current.delete(pos.id);
                  }}
                  className="absolute flex flex-col items-center gap-1.5 text-center transition hover:-translate-y-0.5"
                  style={{ left: pos.x, top: pos.fila * M.altoFila, width: pos.ancho }}
                >
                  <Retrato p={p} />
                  <Cinta texto={`${p.nombre}${p.fallecido ? " ✝" : ""}`} nucleo={p.esNucleo} />
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
