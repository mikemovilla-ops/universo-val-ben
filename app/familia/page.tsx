import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireViewer } from "@/lib/sesion";
import { colocarArbol, nombreCompleto, nombreMostrado } from "@/lib/familia";
import { hoyMadrid, proximoCumpleanos } from "@/lib/fechas";
import { puedeGestionarFamilia } from "@/lib/permisos";
import ArbolFamiliar from "@/components/ArbolFamiliar";
import AyudaRapida from "@/components/AyudaRapida";
import ListaTodos from "@/components/ListaTodos";
import AvisoAcceso from "@/components/AvisoAcceso";

export const dynamic = "force-dynamic";

export default async function PaginaFamilia({ searchParams }: { searchParams: { acceso?: string } }) {
  const v = await requireViewer();
  const personas = await prisma.persona.findMany({ orderBy: { nombre: "asc" } });
  const hoy = hoyMadrid();
  // El árbol se organiza alrededor de uno de los hijos de los 5 (uno de los
  // 5 que tiene a sus padres en el árbol).
  const ancla = personas.find((p) => p.esNucleo && (p.progenitor1Id || p.progenitor2Id))?.id ?? v.personaId;
  const nucleo = new Set(personas.filter((p) => p.esNucleo).map((p) => p.id));
  const arbol = colocarArbol(personas, ancla, (id) => nucleo.has(id));

  const tarjetas = personas.map((p) => ({
    id: p.id,
    nombre: nombreMostrado(p),
    fotoUrl: p.fotoUrl,
    esNucleo: p.esNucleo,
    cumpleHoy: !!p.fechaNacimiento && !p.fechaFallecimiento && proximoCumpleanos(p.fechaNacimiento, hoy).dias === 0,
    fallecido: !!p.fechaFallecimiento,
    casado: p.casados && !!p.parejaId,
  }));

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl">🌳 La familia</h1>
        {puedeGestionarFamilia(v) && (
          <Link href="/familia/nueva" className="boton">
            ➕ Añadir persona
          </Link>
        )}
      </div>
      <AvisoAcceso acceso={searchParams.acceso} />

      <AyudaRapida
        ancla="familia"
        pasos={[
          "Toca a cualquiera para ver su ficha: datos, cumpleaños, teléfono, hitos, anécdotas y fotos.",
          "Si en el móvil no cabe todo, desliza el árbol de lado. Para acercar o alejar, pellízcalo con dos dedos o usa − + y ⤢ (ver todo).",
          "Para encontrar a alguien rápido, usa el buscador de «Todos, por orden alfabético», debajo del árbol.",
          "En la ficha de tus hijos, nietos, sobrinos o hermanos puedes rellenar sus hitos. Y en la de cualquiera, contar una anécdota o curiosidad.",
          "Tus propios datos (teléfono, foto…) los cambias en «Mis datos».",
        ]}
      />

      {personas.length === 0 ? (
        <div className="card p-6 text-center space-y-3">
          <p className="text-lg">Todavía no hay nadie en el árbol.</p>
          {puedeGestionarFamilia(v) ? (
            <p className="text-crema/60">
              Empieza por los 5: añade a papá y a mamá, luego a cada hijo (eligiendo sus padres) y marca que son
              «uno de los 5».
            </p>
          ) : (
            <p className="text-crema/60">El administrador lo está preparando.</p>
          )}
        </div>
      ) : (
        <ArbolFamiliar personas={tarjetas} arbol={arbol} />
      )}

      {personas.length > 0 && (
        <section className="card p-4">
          <h2 className="font-display text-lg mb-3">Todos, por orden alfabético</h2>
          <ListaTodos
            personas={personas
              .map((p) => ({
                id: p.id,
                nombre: nombreMostrado(p),
                completo: p.apodo || p.apellidos ? nombreCompleto(p) : null,
                fotoUrl: p.fotoUrl,
              }))
              .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))}
          />
        </section>
      )}
    </div>
  );
}
