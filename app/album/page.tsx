import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireViewer } from "@/lib/sesion";
import { nombreMostrado } from "@/lib/familia";
import AyudaRapida from "@/components/AyudaRapida";
import SubirFotosAlbum from "@/components/SubirFotosAlbum";
import EnlaceConCarga from "@/components/EnlaceConCarga";
import Avatar from "@/components/Avatar";
import { condicionAnio, contarPorAnio, leerFiltroAnio, urlAlbum } from "@/lib/fotos";

export const dynamic = "force-dynamic";

const POR_PAGINA = 60;

export default async function Album({
  searchParams,
}: {
  searchParams: { persona?: string; anio?: string; n?: string };
}) {
  await requireViewer();
  const limite = Math.min(Math.max(Number(searchParams.n) || POR_PAGINA, POR_PAGINA), 2000);
  const personaId = searchParams.persona || null;
  const anio = leerFiltroAnio(searchParams.anio);
  const dePersona = personaId ? { etiquetas: { some: { personaId } } } : {};
  const filtro = { ...dePersona, ...condicionAnio(anio) };

  const [personas, fotos, total, fechas] = await Promise.all([
    prisma.persona.findMany({ select: { id: true, nombre: true, apodo: true, fotoUrl: true } }),
    prisma.foto.findMany({
      where: filtro,
      // Primero las más recientes por fecha de la foto; las que no tienen
      // fecha, por cuándo se subieron.
      orderBy: [{ fecha: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
      take: limite,
    }),
    prisma.foto.count({ where: filtro }),
    // Para la fila de años: solo la fecha de cada foto (de esa persona, si
    // se está filtrando por alguien), que es muy poco aunque haya miles.
    prisma.foto.findMany({ where: dePersona, select: { fecha: true } }),
  ]);
  const opciones = personas
    .map((p) => ({ id: p.id, nombre: nombreMostrado(p), fotoUrl: p.fotoUrl }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  const filtrada = opciones.find((p) => p.id === personaId);
  const { anios, sinFecha } = contarPorAnio(fechas.map((f) => f.fecha));
  const totalPersona = fechas.length;
  const textoAnio = anio === null ? "" : anio === "sin" ? " sin fecha" : ` de ${anio}`;

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-5">
      <h1 className="font-display text-3xl">📷 Álbum</h1>

      <AyudaRapida
        ancla="album"
        pasos={[
          <>Pulsa <strong>«Subir fotos»</strong> y elige una o varias de tu móvil.</>,
          "Escribe qué es, dónde y cuándo (si no te acuerdas del día exacto, pon uno aproximado).",
          "Toca el nombre de cada persona que sale para etiquetarla. Así aparecerá en su ficha.",
          "Para ver las de un año concreto, toca ese año en la fila de años (encima de las fotos).",
          "Toca una foto para verla en grande, editarla o descargarla.",
        ]}
      />

      <SubirFotosAlbum personas={opciones} />

      <details className="card p-4" open={!!filtrada}>
        <summary className="cursor-pointer text-crema/80">
          {filtrada ? (
            <>
              Viendo las fotos de <strong>{filtrada.nombre}</strong>
            </>
          ) : (
            "👤 Ver solo las fotos de alguien"
          )}
        </summary>
        <div className="mt-3 flex flex-wrap gap-2">
          {filtrada && (
            <Link
              href={urlAlbum({ anio })}
              className="rounded-full border border-crema/20 px-3 py-1.5 text-sm hover:bg-crema/10"
            >
              ✕ Ver las de todos
            </Link>
          )}
          {opciones.map((p) => (
            <Link
              key={p.id}
              href={urlAlbum({ persona: p.id, anio })}
              className={`flex items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-sm ${
                p.id === personaId ? "border-miel bg-miel/20" : "border-crema/15 hover:bg-crema/5"
              }`}
            >
              <Avatar nombre={p.nombre} fotoUrl={p.fotoUrl} size={26} />
              {p.nombre}
            </Link>
          ))}
        </div>
      </details>

      {/* Fila de años: toca uno para ver solo las fotos de ese año */}
      {(anios.length > 0 || sinFecha > 0) && (
        <nav aria-label="Ver por año" className="-mx-4 overflow-x-auto px-4">
          <div className="flex w-max gap-2 pb-1">
            {[
              { clave: "todas", texto: "Todas", total: totalPersona, valor: null as typeof anio, activo: anio === null },
              ...anios.map((a) => ({ clave: String(a.anio), texto: String(a.anio), total: a.total, valor: a.anio as typeof anio, activo: anio === a.anio })),
              ...(sinFecha > 0
                ? [{ clave: "sin", texto: "Sin fecha", total: sinFecha, valor: "sin" as typeof anio, activo: anio === "sin" }]
                : []),
            ].map((b) => (
              <Link
                key={b.clave}
                href={urlAlbum({ persona: personaId, anio: b.valor })}
                scroll={false}
                aria-current={b.activo ? "page" : undefined}
                className={`flex items-baseline gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm transition ${
                  b.activo ? "border-miel bg-miel text-nogaldark font-semibold" : "border-crema/15 text-crema/80 hover:bg-crema/10"
                }`}
              >
                {b.texto}
                <span className={`text-xs ${b.activo ? "text-nogaldark/70" : "text-crema/40"}`}>{b.total}</span>
              </Link>
            ))}
          </div>
        </nav>
      )}

      {fotos.length === 0 ? (
        <p className="card p-6 text-center text-crema/50">
          {filtrada
            ? `Todavía no hay fotos${textoAnio} con ${filtrada.nombre} etiquetado.`
            : anio !== null
              ? `No hay fotos${textoAnio}.`
              : "Todavía no hay fotos. ¡Sube la primera!"}
        </p>
      ) : (
        <div className="grid grid-cols-3 gap-1 sm:grid-cols-4 md:grid-cols-5 sm:gap-1.5">
          {fotos.map((f) => (
            <EnlaceConCarga key={f.id} href={`/album/${f.id}`} className="block aspect-square overflow-hidden rounded-md bg-corteza">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={f.url} alt={f.pie ?? ""} loading="lazy" className="h-full w-full object-cover hover:scale-105 transition" />
            </EnlaceConCarga>
          ))}
        </div>
      )}

      {total > fotos.length && (
        <div className="text-center">
          <Link href={urlAlbum({ persona: personaId, anio, n: limite + POR_PAGINA })} scroll={false} className="boton-secundario">
            Ver más fotos ({total - fotos.length} más)
          </Link>
        </div>
      )}
    </div>
  );
}
