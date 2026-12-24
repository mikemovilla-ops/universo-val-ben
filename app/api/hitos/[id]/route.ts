import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cargarFamilia, noAutorizado, viewerApi } from "@/lib/sesion";
import { puedeEscribirHitos } from "@/lib/permisos";
import { leerHito } from "@/lib/hitos";

async function cargar(id: string) {
  return prisma.hito.findUnique({ where: { id }, select: { personaId: true, clave: true } });
}

// Editar un hito propio (los predefinidos se editan con el POST de la
// persona, por su clave).
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const v = await viewerApi();
  if (v instanceof NextResponse) return v;
  const hito = await cargar(params.id);
  if (!hito) return NextResponse.json({ error: "No existe." }, { status: 404 });
  if (!puedeEscribirHitos(v, hito.personaId, await cargarFamilia())) return noAutorizado();

  const body = (await req.json()) as Record<string, unknown>;
  const h = leerHito(body, new Date().getUTCFullYear());
  if ("error" in h) return NextResponse.json({ error: h.error }, { status: 400 });
  const titulo = typeof body.titulo === "string" ? body.titulo.trim().slice(0, 120) : "";
  await prisma.hito.update({
    where: { id: params.id },
    data: { ...h, ...(titulo && !hito.clave ? { titulo } : {}), autorId: v.personaId },
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const v = await viewerApi();
  if (v instanceof NextResponse) return v;
  const hito = await cargar(params.id);
  if (!hito) return NextResponse.json({ ok: true });
  if (!puedeEscribirHitos(v, hito.personaId, await cargarFamilia())) return noAutorizado();
  await prisma.hito.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
