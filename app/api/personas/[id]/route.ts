import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cargarFamilia, noAutorizado, viewerApi } from "@/lib/sesion";
import { nivelEdicion, puedeGestionarFamilia } from "@/lib/permisos";
import {
  cambiarPareja,
  comprobarEmailsLibres,
  esErrorEmailRepetido,
  leerDatosPersona,
  marcarCasados,
} from "@/lib/personas";

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const v = await viewerApi();
  if (v instanceof NextResponse) return v;
  const persona = await prisma.persona.findUnique({ where: { id: params.id }, select: { email: true, emailAvisos: true } });
  if (!persona) return NextResponse.json({ error: "Esa persona ya no está en el árbol." }, { status: 404 });
  // "Tiene cuenta": ya puede entrar, con su email o con el de avisos
  const tieneCuenta = !!(persona.email || persona.emailAvisos);
  const nivel = nivelEdicion(v, params.id, await cargarFamilia(), tieneCuenta);
  if (!nivel) return noAutorizado();

  const body = (await req.json()) as Record<string, unknown>;
  const { datos, parejaId, casados, error } = leerDatosPersona(body, {
    nivel,
    idPropio: params.id,
    // Sus emails: ella misma, el admin, o la familia si todavía no puede entrar
    tocarEmails: nivel !== "familiar" || !tieneCuenta,
  });
  if (error) return NextResponse.json({ error }, { status: 400 });

  try {
    const ocupado = await comprobarEmailsLibres(prisma, datos, params.id);
    if (ocupado) return NextResponse.json({ error: ocupado }, { status: 400 });
    await prisma.$transaction(async (tx) => {
      await tx.persona.update({ where: { id: params.id }, data: datos });
      if (parejaId !== undefined) await cambiarPareja(tx, params.id, parejaId);
      if (casados !== undefined) await marcarCasados(tx, params.id, casados);
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (esErrorEmailRepetido(e)) {
      return NextResponse.json({ error: "Ya hay otra persona con ese email." }, { status: 400 });
    }
    throw e;
  }
}

// Quitar a alguien del árbol (solo el admin). Sus hijos se quedan sin ese
// progenitor, su pareja sin pareja; se borran sus hitos, recuerdos y
// etiquetas en fotos, pero no las fotos ni las recetas.
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const v = await viewerApi();
  if (v instanceof NextResponse) return v;
  if (!puedeGestionarFamilia(v)) return noAutorizado();
  await prisma.persona.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
