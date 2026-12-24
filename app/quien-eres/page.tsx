import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getViewerReal } from "@/lib/sesion";
import { nombreCompleto, nombreMostrado } from "@/lib/familia";
import SelectorQuienEres from "@/components/SelectorQuienEres";

export const dynamic = "force-dynamic";

// Para quien ha entrado con un email que la app no conoce: dice quién es y
// el admin lo aprueba. Mientras tanto no ve nada más de la app (solo los
// nombres de esta lista).
export default async function QuienEres() {
  const v = await getViewerReal();
  if (!v) redirect("/entrar");
  if (!v.pendiente) redirect("/");

  const personas = await prisma.persona.findMany({
    where: { fechaFallecimiento: null },
    select: { id: true, nombre: true, apodo: true, apellidos: true },
  });
  const lista = personas
    .map((p) => ({
      id: p.id,
      nombre: p.apodo ? `${nombreMostrado(p)} (${nombreCompleto(p)})` : nombreCompleto(p),
    }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));

  return (
    <div className="max-w-md mx-auto px-4 py-8 space-y-5">
      <div className="text-center space-y-2">
        <p className="text-4xl">👋</p>
        <h1 className="font-display text-3xl">¿Quién eres?</h1>
        <p className="text-crema/70">
          Has entrado con <strong className="break-all">{v.email}</strong>, que todavía no está en la app. Dinos quién eres
          y el administrador lo confirmará.
        </p>
      </div>
      <SelectorQuienEres personas={lista} email={v.email ?? ""} />
    </div>
  );
}
