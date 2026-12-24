import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { cargarFamilia, requireViewer } from "@/lib/sesion";
import { nivelEdicion } from "@/lib/permisos";
import { nombreMostrado } from "@/lib/familia";
import { opcionesPersonas, valoresDePersona } from "@/lib/vista";
import FormPersona from "@/components/FormPersona";

export const dynamic = "force-dynamic";

// Editar a alguien: el admin todo; cada uno lo suyo, lo de su pareja y sus
// hijos, y lo de sus padres y abuelos que no tienen cuenta (ver
// nivelEdicion).
export default async function EditarPersona({ params }: { params: { id: string } }) {
  const v = await requireViewer();
  const [persona, familia] = await Promise.all([prisma.persona.findUnique({ where: { id: params.id } }), cargarFamilia()]);
  if (!persona) notFound();
  const tieneCuenta = !!(persona.email || persona.emailAvisos);
  const nivel = nivelEdicion(v, persona.id, familia, tieneCuenta);
  if (!nivel) redirect(`/familia/${persona.id}`);
  const otras =
    nivel === "admin" ? await prisma.persona.findMany({ select: { id: true, nombre: true, apodo: true, apellidos: true } }) : [];

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-5">
      <h1 className="font-display text-3xl">Editar a {nombreMostrado(persona)}</h1>
      <FormPersona
        modo="editar"
        nivel={nivel}
        id={persona.id}
        inicial={valoresDePersona(persona)}
        otras={opcionesPersonas(otras, persona.id)}
        tienePareja={!!persona.parejaId}
        // Los emails de alguien que ya puede entrar: solo él/ella o el admin
        puedeEmails={nivel !== "familiar" || !tieneCuenta}
      />
    </div>
  );
}
