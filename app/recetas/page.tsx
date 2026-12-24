import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { cargarFamilia, requireViewer } from "@/lib/sesion";
import { nombreMostrado } from "@/lib/familia";
import { formatFechaInstante } from "@/lib/fechas";
import { coincideBusqueda, ESTADOS_RECETA, esEstadoReceta, type EstadoRecetaTipo } from "@/lib/recetas";
import { puedeEscribirReceta, puedeEscribirRecetaNueva, puedePedirRecetas } from "@/lib/permisos";
import AyudaRapida from "@/components/AyudaRapida";
import NuevaReceta from "@/components/NuevaReceta";
import EtiquetaEstado from "@/components/EtiquetaEstado";
import EnlaceConCarga from "@/components/EnlaceConCarga";

export const dynamic = "force-dynamic";

export default async function Recetas({ searchParams }: { searchParams: { estado?: string; q?: string } }) {
  const v = await requireViewer();
  const q = (searchParams.q ?? "").trim();

  // Son como mucho unos cientos: se cargan todas y se filtra aquí, para
  // poder buscar sin que importen las tildes (ver coincideBusqueda).
  const [todas, familia, personas] = await Promise.all([
    prisma.receta.findMany({
      orderBy: { updatedAt: "desc" },
      include: {
        pedidaPor: { select: { nombre: true, apodo: true } },
        redactor: { select: { nombre: true, apodo: true } },
        destinatarios: { select: { id: true, nombre: true, apodo: true } },
        ingredientes: { select: { nombre: true } },
        pasos: q ? { select: { texto: true } } : false,
      },
    }),
    cargarFamilia(),
    prisma.persona.findMany({ select: { id: true, nombre: true, apodo: true, fotoUrl: true } }),
  ]);

  // A quién le puedes pedir una receta: hermanos y ancestros (un admin que
  // no está en el árbol, a cualquiera).
  const porId = new Map(personas.map((p) => [p.id, p]));
  const posibles = (v.personaId ? familia.aQuienPuedePedir(v.personaId) : personas.map((p) => p.id))
    .map((id) => porId.get(id))
    .filter((p): p is NonNullable<typeof p> => !!p)
    .map((p) => ({ id: p.id, nombre: nombreMostrado(p), fotoUrl: p.fotoUrl }));

  // Pedidas que te toca escribir a ti
  const paraMi = (r: (typeof todas)[number]) =>
    r.estado === "PEDIDA" &&
    !!v.personaId &&
    puedeEscribirReceta(
      { ...v, isAdmin: false },
      { ...r, destinatarios: r.destinatarios.map((d) => d.id) }
    );
  const pedidasParaMi = todas.filter(paraMi).length;
  // Las que estás escribiendo tú y todavía no has terminado
  const escribiendoYo = (r: (typeof todas)[number]) =>
    r.estado === "EN_CURSO" && !!v.personaId && r.redactorId === v.personaId;
  const enCursoMias = todas.filter(escribiendoYo).length;
  // Puntito en la pestaña donde tienes algo por hacer
  const avisoEn: Partial<Record<EstadoRecetaTipo, boolean>> = { PEDIDA: pedidasParaMi > 0, EN_CURSO: enCursoMias > 0 };

  const cuenta = (e: EstadoRecetaTipo) => todas.filter((r) => r.estado === e).length;
  // Por defecto: si te han pedido alguna, primero las pedidas; si estás
  // escribiendo alguna, esas; si no, las listas.
  const estado: EstadoRecetaTipo = esEstadoReceta(searchParams.estado)
    ? searchParams.estado
    : pedidasParaMi > 0
      ? "PEDIDA"
      : enCursoMias > 0
        ? "EN_CURSO"
        : "LISTA";
  const listaYa = (xs: typeof todas) =>
    // Primero las tuyas (pedidas a ti, o que estás escribiendo)
    [...xs].sort((a, b) => Number(paraMi(b) || escribiendoYo(b)) - Number(paraMi(a) || escribiendoYo(a)));

  const visibles = q
    ? todas.filter((r) =>
        coincideBusqueda(
          {
            titulo: r.titulo,
            nota: r.nota,
            categoria: r.categoria,
            ingredientes: r.ingredientes.map((i) => i.nombre),
            pasos: (r.pasos ?? []).map((p) => p.texto),
          },
          q
        )
      )
    : listaYa(todas.filter((r) => r.estado === estado));

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-5">
      <h1 className="font-display text-3xl">🍲 Recetas</h1>

      <AyudaRapida
        ancla="recetas"
        pasos={[
          <>Pide una receta con <strong>«Pedir una receta»</strong> y elige a quién se la pides: a tus padres, abuelos, tíos, hermanos… Va a la lista de <strong>Pedidas</strong>.</>,
          <>Si te piden una a ti, te sale arriba marcada <strong>«Para ti»</strong>. Entra y pulsa <strong>«Empezar a escribirla»</strong>: pasa a <strong>Escribiéndose</strong>.</>,
          <>Se escriben primero los ingredientes y luego los pasos. Se puede guardar a medias y seguir otro día.</>,
          <>Al pulsar <strong>«Terminada»</strong> pasa a <strong>Listas</strong> y avisamos por email a quien la pidió.</>,
          <>¿Quieres compartir una receta tuya sin que te la pidan? <strong>«Escribir una receta nueva»</strong>.</>,
          <>Usa el buscador para encontrar una receta por su nombre o por un ingrediente.</>,
        ]}
      />

      <NuevaReceta puedePedir={puedePedirRecetas(v)} puedeEscribir={puedeEscribirRecetaNueva(v)} posibles={posibles} />

      {pedidasParaMi > 0 && estado !== "PEDIDA" && !q && (
        <Link href="/recetas?estado=PEDIDA" className="card block p-4 border-miel/40 hover:bg-corteza">
          📋 Te han pedido {pedidasParaMi} receta{pedidasParaMi === 1 ? "" : "s"}.{" "}
          <span className="text-mielbrillante">Verlas →</span>
        </Link>
      )}
      {enCursoMias > 0 && estado !== "EN_CURSO" && !q && (
        <Link href="/recetas?estado=EN_CURSO" className="card block p-4 border-cielo/40 hover:bg-corteza">
          ✍️ Tienes {enCursoMias} receta{enCursoMias === 1 ? "" : "s"} a medio escribir.{" "}
          <span className="text-mielbrillante">Seguir →</span>
        </Link>
      )}

      <form action="/recetas" className="flex gap-2">
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="🔍 Buscar: nombre, ingrediente…"
          className="campo flex-1"
        />
        <button type="submit" className="boton-secundario">
          Buscar
        </button>
      </form>

      {q ? (
        <p className="text-crema/60">
          {visibles.length === 0 ? "No hay ninguna receta" : `${visibles.length} receta${visibles.length === 1 ? "" : "s"}`}{" "}
          con «{q}».{" "}
          <Link href="/recetas" className="text-mielbrillante underline">
            Quitar búsqueda
          </Link>
        </p>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {ESTADOS_RECETA.map((e) => (
            <Link
              key={e.valor}
              href={`/recetas?estado=${e.valor}`}
              className={`relative rounded-2xl border px-2 py-3 text-center transition ${
                estado === e.valor ? e.clase + " font-semibold" : "border-crema/10 text-crema/60 hover:bg-crema/5"
              }`}
            >
              {avisoEn[e.valor] && (
                <span
                  className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-coral"
                  aria-label="Tienes recetas aquí por hacer"
                />
              )}
              <span className="block text-xl">{e.emoji}</span>
              <span className="block text-sm">{e.titulo}</span>
              <span className="block text-xs opacity-70">{cuenta(e.valor)}</span>
            </Link>
          ))}
        </div>
      )}

      {!q && <p className="text-sm text-crema/50">{ESTADOS_RECETA.find((e) => e.valor === estado)!.explicacion}</p>}

      <ul className="space-y-2">
        {visibles.length === 0 && !q && <li className="card p-5 text-center text-crema/50">No hay ninguna aquí.</li>}
        {visibles.map((r) => (
          <li key={r.id}>
            <EnlaceConCarga href={`/recetas/${r.id}`} className="card flex gap-3 p-3 hover:bg-corteza">
              {r.fotoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={r.fotoUrl} alt="" loading="lazy" className="h-20 w-20 shrink-0 rounded-xl object-cover" />
              ) : (
                <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-nogaldark/60 text-3xl">
                  🍽️
                </span>
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-display text-lg leading-tight">{r.titulo}</h2>
                  <span className="flex shrink-0 gap-1">
                    {paraMi(r) && (
                      <span className="rounded-full bg-miel px-2 py-0.5 text-xs font-semibold text-nogaldark">Para ti</span>
                    )}
                    {escribiendoYo(r) && (
                      <span className="rounded-full bg-cielo px-2 py-0.5 text-xs font-semibold text-nogaldark">Tuya</span>
                    )}
                    {q && <EtiquetaEstado estado={r.estado} />}
                  </span>
                </div>
                {r.categoria && <p className="text-xs text-crema/50">{r.categoria}</p>}
                <p className="text-sm text-crema/60">
                  {r.pedidaPor && (
                    <>
                      🙋 {nombreMostrado(r.pedidaPor)}
                      {r.destinatarios.length > 0 && <> se la pide a {r.destinatarios.map(nombreMostrado).join(", ")}</>}
                    </>
                  )}
                  {r.pedidaPor && r.redactor && " · "}
                  {r.redactor && <>✍️ {r.estado === "LISTA" ? "Escrita por" : "La escribe"} {nombreMostrado(r.redactor)}</>}
                </p>
                <p className="text-xs text-crema/35">
                  {r.estado === "PEDIDA"
                    ? `Pedida el ${formatFechaInstante(r.createdAt)}`
                    : r.estado === "LISTA" && r.terminadaAt
                      ? `Terminada el ${formatFechaInstante(r.terminadaAt)}`
                      : `Última modificación: ${formatFechaInstante(r.updatedAt)}`}
                </p>
              </div>
            </EnlaceConCarga>
          </li>
        ))}
      </ul>
    </div>
  );
}
