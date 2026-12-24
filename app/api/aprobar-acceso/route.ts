import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getViewerReal } from "@/lib/sesion";
import { nombreMostrado } from "@/lib/familia";
import { comprobarSolicitud, emailOcupado } from "@/lib/acceso";
import { avisarAccesoAprobado } from "@/lib/email";

// El admin pulsa "aprobar" en el email de "X dice que es Y": ese email queda
// en la ficha de Y para entrar (como email principal si no tenía ninguno;
// si no, como "otro email", el de avisos) y a X le llega que ya puede entrar.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const base = `${url.protocol}//${url.host}`;
  const volver = (ruta: string) => NextResponse.redirect(`${base}${ruta}`);

  const v = await getViewerReal();
  if (!v) return volver(`/entrar?callbackUrl=${encodeURIComponent(url.pathname + url.search)}`);
  if (!v.isAdmin) return volver("/");

  const r = comprobarSolicitud(
    {
      email: url.searchParams.get("email"),
      persona: url.searchParams.get("persona"),
      caduca: url.searchParams.get("caduca"),
      firma: url.searchParams.get("firma"),
    },
    Date.now(),
    process.env.NEXTAUTH_SECRET ?? ""
  );
  if (!r.ok) return volver(`/familia?acceso=${encodeURIComponent(r.motivo)}`);

  const [persona, todas] = await Promise.all([
    prisma.persona.findUnique({ where: { id: r.personaId } }),
    prisma.persona.findMany({ select: { id: true, email: true, emailAvisos: true } }),
  ]);
  if (!persona) return volver(`/familia?acceso=${encodeURIComponent("Esa persona ya no está en el árbol.")}`);
  const ficha = `/familia/${persona.id}`;
  const ya = [persona.email, persona.emailAvisos].map((e) => e?.toLowerCase());
  if (ya.includes(r.email)) return volver(`${ficha}?acceso=ya`);
  if (emailOcupado(r.email, persona.id, todas)) {
    return volver(`${ficha}?acceso=${encodeURIComponent(`${r.email} ya lo usa otra persona de la familia.`)}`);
  }

  if (!persona.email) {
    await prisma.persona.update({ where: { id: persona.id }, data: { email: r.email } });
  } else if (!persona.emailAvisos) {
    await prisma.persona.update({ where: { id: persona.id }, data: { emailAvisos: r.email } });
  } else {
    return volver(
      `${ficha}?acceso=${encodeURIComponent(
        `${nombreMostrado(persona)} ya tiene dos emails. Cambia uno en su ficha (Editar datos) por ${r.email}.`
      )}`
    );
  }
  await avisarAccesoAprobado(r.email, nombreMostrado(persona));
  return volver(`${ficha}?acceso=ok`);
}
