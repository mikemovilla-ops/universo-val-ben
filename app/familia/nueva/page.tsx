import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { cargarFamilia, requireViewer } from "@/lib/sesion";
import { puedeAnadirPersona, puedeAnadirProgenitorDe, puedeGestionarFamilia } from "@/lib/permisos";
import { nombreMostrado } from "@/lib/familia";
import { opcionesPersonas } from "@/lib/vista";
import FormPersona, { VALORES_VACIOS } from "@/components/FormPersona";

export const dynamic = "force-dynamic";

// Dar de alta a alguien. Se llega desde los atajos de cada ficha:
//  ?padre=X      → hijo/a de X (y de su pareja)
//  ?pareja=X     → pareja de X
//  ?hijoDe=X     → padre o madre de X ("Añadir padre/madre")
//  ?hermanoDe=X  → hermano/a de X: mismos padres (solo admin)
//  ?email=&nombre= → desde el aviso de "X ha intentado entrar" (solo admin)
// El admin ve el formulario completo; los demás solo pueden añadir su
// núcleo (pareja, hijos, sus padres y abuelos) y la relación va fijada.
export default async function NuevaPersona({
  searchParams,
}: {
  searchParams: { padre?: string; pareja?: string; hijoDe?: string; hermanoDe?: string; email?: string; nombre?: string };
}) {
  const v = await requireViewer();
  const [personas, familia] = await Promise.all([
    prisma.persona.findMany({ select: { id: true, nombre: true, apodo: true, apellidos: true } }),
    cargarFamilia(),
  ]);
  const porId = new Map(personas.map((p) => [p.id, p]));
  const nombre = (id: string | null | undefined) => (id && porId.get(id) ? nombreMostrado(porId.get(id)!) : "");
  const existe = (id?: string) => !!id && porId.has(id);

  // "Añadir padre/madre": si ya tiene uno sin pareja, el nuevo se propone
  // como su pareja.
  const hijoDe = existe(searchParams.hijoDe) ? searchParams.hijoDe! : null;
  const otroProgenitor = hijoDe ? familia.progenitores(hijoDe).find((p) => !familia.pareja(p)) ?? null : null;
  const relacionPadre = hijoDe
    ? {
        texto: `Vas a añadir al padre o la madre de ${nombre(hijoDe)}${
          otroProgenitor ? `. Quedará como pareja de ${nombre(otroProgenitor)}.` : "."
        } Si tiene hermanos de padre y madre, también será su padre o madre.`,
        datos: { hijoDe, ...(otroProgenitor ? { parejaId: otroProgenitor } : {}) },
      }
    : undefined;

  // ---- Admin: formulario completo, con lo que venga ya rellenado ----
  if (puedeGestionarFamilia(v)) {
    if (hijoDe && !puedeAnadirProgenitorDe(v, hijoDe, familia)) redirect(`/familia/${hijoDe}`);
    const [nombreGoogle, ...apellidosGoogle] = (searchParams.nombre ?? "").trim().split(/\s+/);
    const inicial = {
      ...VALORES_VACIOS,
      email: (searchParams.email ?? "").trim().toLowerCase().slice(0, 200),
      nombre: (nombreGoogle ?? "").slice(0, 80),
      apellidos: apellidosGoogle.join(" ").slice(0, 120),
      parejaId: existe(searchParams.pareja) ? searchParams.pareja! : otroProgenitor ?? "",
    };
    if (existe(searchParams.padre)) {
      inicial.progenitor1Id = searchParams.padre!;
      inicial.progenitor2Id = familia.pareja(searchParams.padre!) ?? "";
    }
    if (existe(searchParams.hermanoDe)) {
      const [p1, p2] = familia.progenitores(searchParams.hermanoDe!);
      inicial.progenitor1Id = p1 ?? "";
      inicial.progenitor2Id = p2 ?? "";
    }
    const relacionHermano = existe(searchParams.hermanoDe)
      ? { texto: `Vas a añadir a un hermano o hermana de ${nombre(searchParams.hermanoDe)}: ya lleva sus mismos padres.`, datos: {} }
      : undefined;

    return (
      <div className="max-w-2xl mx-auto px-4 py-6 space-y-5">
        <h1 className="font-display text-3xl">Añadir a la familia</h1>
        {searchParams.email && (
          <p className="card p-4 text-crema/80">
            🚪 <strong>{searchParams.nombre || searchParams.email}</strong> intentó entrar con{" "}
            <strong className="break-all">{searchParams.email}</strong>. Ya está puesto abajo: completa sus datos, su lugar
            en el árbol y qué puede hacer.
          </p>
        )}
        <FormPersona
          modo="nueva"
          nivel="admin"
          inicial={inicial}
          otras={opcionesPersonas(personas)}
          relacion={relacionPadre ?? relacionHermano}
        />
      </div>
    );
  }

  // ---- Los demás: su núcleo, con la relación fijada ----
  const yo = v.personaId;
  let relacion: { texto: string; datos: Record<string, string | null> } | undefined;
  if (hijoDe) {
    if (puedeAnadirProgenitorDe(v, hijoDe, familia)) relacion = relacionPadre;
  } else if (yo && searchParams.padre === yo) {
    const pareja = familia.pareja(yo);
    const datos = { progenitor1Id: yo, progenitor2Id: pareja, parejaId: null };
    if (puedeAnadirPersona(v, datos, familia)) {
      relacion = { texto: `Vas a añadir a un hijo o hija tuyo${pareja ? ` y de ${nombre(pareja)}` : ""}.`, datos };
    }
  } else if (yo && searchParams.pareja === yo) {
    const datos = { progenitor1Id: null, progenitor2Id: null, parejaId: yo };
    if (puedeAnadirPersona(v, datos, familia)) relacion = { texto: "Vas a añadir a tu pareja.", datos };
  }
  if (!relacion) redirect(yo ? `/familia/${yo}` : "/familia");

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-5">
      <h1 className="font-display text-3xl">Añadir a la familia</h1>
      <FormPersona modo="nueva" nivel="familiar" inicial={VALORES_VACIOS} otras={[]} relacion={relacion} />
    </div>
  );
}
