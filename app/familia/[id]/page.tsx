import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { cargarFamilia, requireViewer } from "@/lib/sesion";
import { nombreCompleto, nombreMostrado } from "@/lib/familia";
import { formatDiaMes, formatFechaInstante, hoyMadrid, proximoCumpleanos, textoDiasHasta } from "@/lib/fechas";
import CarnetFamilia from "@/components/CarnetFamilia";
import AvisoAcceso from "@/components/AvisoAcceso";
import {
  puedeBorrarRecuerdo,
  puedeAnadirProgenitorDe,
  puedeEditarPersona,
  puedeEscribirAnecdotas,
  puedeEscribirHitos,
  puedeGestionarFamilia,
} from "@/lib/permisos";
import { enlaceWhatsapp } from "@/lib/vista";
import Avatar from "@/components/Avatar";
import EnlaceConCarga from "@/components/EnlaceConCarga";
import HitosPersona from "@/components/HitosPersona";
import RecuerdosPersona from "@/components/RecuerdosPersona";
import BotonAccion from "@/components/BotonAccion";
import SeccionDesplegable from "@/components/SeccionDesplegable";
import { HITOS_PREDEFINIDOS } from "@/lib/hitos";

export const dynamic = "force-dynamic";

export default async function FichaPersona({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: { acceso?: string };
}) {
  const v = await requireViewer();
  const [persona, familia, todas] = await Promise.all([
    prisma.persona.findUnique({
      where: { id: params.id },
      include: {
        hitos: { include: { autor: true }, orderBy: { createdAt: "asc" } },
        recuerdos: { include: { autor: true }, orderBy: { createdAt: "desc" } },
        etiquetas: { include: { foto: true }, orderBy: { foto: { createdAt: "desc" } }, take: 12 },
        _count: { select: { etiquetas: true } },
      },
    }),
    cargarFamilia(),
    prisma.persona.findMany({ select: { id: true, nombre: true, apodo: true, fotoUrl: true } }),
  ]);
  if (!persona) notFound();

  const porId = new Map(todas.map((p) => [p.id, p]));
  const hoy = hoyMadrid();
  const nombre = nombreMostrado(persona);
  const vivo = !persona.fechaFallecimiento;
  const cumple = persona.fechaNacimiento && vivo ? proximoCumpleanos(persona.fechaNacimiento, hoy) : null;
  const whatsapp = persona.telefono ? enlaceWhatsapp(persona.telefono) : null;
  // Hitos: ella, sus ancestros, tíos y hermanos. Anécdotas: cualquiera.
  const puedeHitos = puedeEscribirHitos(v, persona.id, familia);
  const puedeAnecdotas = puedeEscribirAnecdotas(v);
  const admin = puedeGestionarFamilia(v);
  // Para el título de "Hitos": cuántos hay rellenos de los posibles.
  const hitosPropios = persona.hitos.filter((h) => !h.clave).length;
  const hitosRellenos = persona.hitos.length;

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-5">
      <Link href="/familia" className="text-sm text-crema/50 hover:text-crema">
        ← Volver al árbol
      </Link>
      <AvisoAcceso acceso={searchParams.acceso} />

      {/* Cabecera: el carnet de la familia */}
      <h1 className="sr-only">{nombreCompleto(persona)}</h1>
      <CarnetFamilia
        persona={persona}
        nombreVisible={nombre}
        hoy={hoy}
        cumpleHoy={cumple?.dias === 0 ? cumple.edad : null}
        // Visto desde quien abre la ficha (o desde quien se esté "viendo
        // como" en pruebas). Un admin que no está en el árbol no tiene
        // parentesco con nadie.
        parentesco={v.personaId ? familia.parentesco(v.personaId, persona.id) : null}
      />

      {/* Contacto y lo que no cabe en el carnet */}
      <SeccionDesplegable titulo="📋 Contacto y más">
        <dl className="grid gap-3 sm:grid-cols-2">
          {cumple && cumple.dias > 0 && (
            <div>
              <dt className="text-sm text-crema/50">Próximo cumpleaños</dt>
              <dd>
                🎂 {formatDiaMes(persona.fechaNacimiento!)}: cumple {cumple.edad} {textoDiasHasta(cumple.dias)}
              </dd>
            </div>
          )}
          {persona.telefono && (
            <div>
              <dt className="text-sm text-crema/50">Teléfono</dt>
              <dd className="flex flex-wrap items-center gap-2">
                <span>{persona.telefono}</span>
                <a href={`tel:${persona.telefono.replace(/\s/g, "")}`} className="boton-secundario py-1 px-3 text-sm">
                  📞 Llamar
                </a>
                {whatsapp && (
                  <a href={whatsapp} target="_blank" rel="noreferrer" className="boton-secundario py-1 px-3 text-sm">
                    💬 WhatsApp
                  </a>
                )}
              </dd>
            </div>
          )}
          {persona.email && (
            <div>
              <dt className="text-sm text-crema/50">Email (con el que entra)</dt>
              <dd className="break-all">
                <a href={`mailto:${persona.email}`} className="underline decoration-crema/30">
                  {persona.email}
                </a>
              </dd>
              {/* A dónde le llegan los avisos de la app, si no es al mismo */}
              {!persona.avisosEmail ? (
                <dd className="mt-0.5 text-sm text-crema/50">🔕 Avisos por email desactivados</dd>
              ) : (
                persona.emailAvisos &&
                persona.emailAvisos.toLowerCase() !== persona.email.toLowerCase() && (
                  <dd className="mt-0.5 text-sm text-crema/60 break-all">
                    ✉️ Avisos de la app a:{" "}
                    <a href={`mailto:${persona.emailAvisos}`} className="underline decoration-crema/30">
                      {persona.emailAvisos}
                    </a>
                  </dd>
                )
              )}
            </div>
          )}
          {/* Sin email de Google (no entra en la app) pero con uno de avisos */}
          {!persona.email && persona.emailAvisos && persona.avisosEmail && (
            <div>
              <dt className="text-sm text-crema/50">Avisos de la app a</dt>
              <dd className="break-all">
                <a href={`mailto:${persona.emailAvisos}`} className="underline decoration-crema/30">
                  {persona.emailAvisos}
                </a>
              </dd>
            </div>
          )}
        </dl>
        {persona.sobreMi && <p className="whitespace-pre-line text-crema/85 border-t border-crema/10 pt-3">{persona.sobreMi}</p>}
        {!persona.telefono && !persona.email && !persona.sobreMi && !(cumple && cumple.dias > 0) && (
          <p className="text-crema/40 text-sm">Todavía no hay datos de contacto.</p>
        )}
        <div className="flex flex-wrap gap-2 pt-1">
          {puedeEditarPersona(v, persona.id, familia, !!(persona.email || persona.emailAvisos)) && (
            <Link href={`/familia/${persona.id}/editar`} className="boton-secundario text-sm py-2">
              ✏️ Editar datos
            </Link>
          )}
        </div>
      </SeccionDesplegable>

      {/* Relaciones */}
      <SeccionDesplegable titulo="🌳 Su familia">
        {familia.relaciones(persona.id).length === 0 && <p className="text-crema/40 text-sm">Sin relaciones todavía.</p>}
        {familia.relaciones(persona.id).map((g) => (
          <div key={g.etiqueta}>
            <h3 className="text-sm text-crema/50 mb-1.5">{g.etiqueta}</h3>
            <div className="flex flex-wrap gap-2">
              {g.ids.map((id) => {
                const p = porId.get(id);
                if (!p) return null;
                return (
                  <EnlaceConCarga
                    key={id}
                    href={`/familia/${id}`}
                    className="flex items-center gap-2 rounded-full bg-nogaldark/60 py-1 pl-1 pr-3 hover:bg-crema/10"
                  >
                    <Avatar nombre={nombreMostrado(p)} fotoUrl={p.fotoUrl} size={30} />
                    <span className="text-sm">{nombreMostrado(p)}</span>
                  </EnlaceConCarga>
                );
              })}
            </div>
          </div>
        ))}
        {/* Atajos para ampliar el árbol desde aquí: el admin, todos; cada
            uno, en su ficha, su pareja, sus hijos y sus padres; y en la de
            sus padres/abuelos, "padre/madre" para seguir subiendo. */}
        {(() => {
          const esYo = v.personaId === persona.id;
          const verHijo = admin || esYo;
          const verPareja = (admin || esYo) && !persona.parejaId;
          const verPadre = puedeAnadirProgenitorDe(v, persona.id, familia);
          const tienePadres = familia.progenitores(persona.id).length > 0;
          if (!verHijo && !verPareja && !verPadre && !admin) return null;
          const boton = "boton-secundario text-sm py-2";
          return (
            <div className="flex flex-wrap gap-2 border-t border-crema/10 pt-3">
              {verPadre && (
                <Link href={`/familia/nueva?hijoDe=${persona.id}`} className={boton}>
                  ➕ Añadir padre/madre
                </Link>
              )}
              {admin &&
                (tienePadres ? (
                  <Link href={`/familia/nueva?hermanoDe=${persona.id}`} className={boton}>
                    ➕ Añadir hermano/a
                  </Link>
                ) : (
                  verPadre && (
                    <span className="self-center text-xs text-crema/45">
                      Para añadirle hermanos, primero añade a su padre o madre.
                    </span>
                  )
                ))}
              {verPareja && (
                <Link href={`/familia/nueva?pareja=${persona.id}`} className={boton}>
                  ➕ Añadir pareja
                </Link>
              )}
              {verHijo && (
                <Link href={`/familia/nueva?padre=${persona.id}`} className={boton}>
                  ➕ Añadir hijo/a
                </Link>
              )}
            </div>
          );
        })()}
      </SeccionDesplegable>

      {/* Hitos: plegado de inicio (es la lista más larga) */}
      <SeccionDesplegable
        abiertoInicial={false}
        titulo={
          <>
            ⭐ Hitos{" "}
            <span className="font-body text-sm text-crema/50">
              ({hitosRellenos} de {HITOS_PREDEFINIDOS.length + hitosPropios} rellenos)
            </span>
          </>
        }
      >
        {puedeHitos && (
          <p className="text-sm text-crema/50">Toca «Rellenar» en cualquiera y escribe cuándo fue (como lo recuerdes).</p>
        )}
        <HitosPersona
          personaId={persona.id}
          puedeEditar={puedeHitos}
          hitos={persona.hitos.map((h) => ({
            id: h.id,
            clave: h.clave,
            titulo: h.titulo,
            valor: h.valor,
            detalle: h.detalle,
            fechaAnio: h.fechaAnio,
            fechaMes: h.fechaMes,
            autor: h.autor ? nombreMostrado(h.autor) : null,
          }))}
          nacimiento={persona.fechaNacimiento ? persona.fechaNacimiento.toISOString().slice(0, 10) : null}
        />
      </SeccionDesplegable>

      {/* Anécdotas y curiosidades */}
      <SeccionDesplegable
        titulo={
          <>
            📖 Anécdotas y curiosidades{" "}
            {persona.recuerdos.length > 0 && (
              <span className="font-body text-sm text-crema/50">({persona.recuerdos.length})</span>
            )}
          </>
        }
      >
        <RecuerdosPersona
          personaId={persona.id}
          puedeEscribir={puedeAnecdotas}
          recuerdos={persona.recuerdos.map((r) => ({
            id: r.id,
            tipo: r.tipo,
            texto: r.texto,
            autor: r.autor ? nombreMostrado(r.autor) : null,
            fecha: formatFechaInstante(r.createdAt),
            puedeBorrar: puedeBorrarRecuerdo(v, r.autorId),
          }))}
        />
      </SeccionDesplegable>

      {/* Fotos */}
      <SeccionDesplegable
        titulo={
          <>
            📷 Fotos en las que sale{" "}
            {persona._count.etiquetas > 0 && (
              <span className="font-body text-sm text-crema/50">({persona._count.etiquetas})</span>
            )}
          </>
        }
      >
        {persona._count.etiquetas > 12 && (
          <Link href={`/album?persona=${persona.id}`} className="inline-block text-sm text-mielbrillante underline">
            Ver las {persona._count.etiquetas} en el álbum
          </Link>
        )}
        {persona.etiquetas.length === 0 ? (
          <p className="text-crema/40 text-sm">
            Todavía no está etiquetado en ninguna foto. Al subir fotos al Álbum, toca su nombre para etiquetarle.
          </p>
        ) : (
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
            {persona.etiquetas.map((e) => (
              <EnlaceConCarga key={e.fotoId} href={`/album/${e.fotoId}`} className="block aspect-square overflow-hidden rounded-lg">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={e.foto.url} alt={e.foto.pie ?? ""} loading="lazy" className="h-full w-full object-cover" />
              </EnlaceConCarga>
            ))}
          </div>
        )}
      </SeccionDesplegable>

      {admin && (
        <div className="pt-2">
          <BotonAccion
            url={`/api/personas/${persona.id}`}
            metodo="DELETE"
            confirmar={`¿Seguro que quieres quitar a ${nombre} del árbol? Se borrarán sus hitos y anécdotas (las fotos y recetas se quedan).`}
            irA="/familia"
            className="boton-peligro text-sm"
          >
            🗑️ Quitar del árbol
          </BotonAccion>
        </div>
      )}
    </div>
  );
}
