import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getViewerReal } from "@/lib/sesion";
import { nombreCompleto, nombreMostrado } from "@/lib/familia";
import { crearSolicitud } from "@/lib/acceso";
import { avisarAccesoDenegado, avisarSolicitudAcceso, debeAvisarDenegado } from "@/lib/email";

// "¿Quién eres?": quien ha entrado con un email desconocido dice qué
// persona es (o que no está). Al admin le llega un email con un enlace
// firmado para aprobarlo (ver app/api/aprobar-acceso).
export async function POST(req: Request) {
  const v = await getViewerReal();
  if (!v) return NextResponse.json({ error: "Tienes que entrar primero." }, { status: 401 });
  if (!v.pendiente || !v.email) return NextResponse.json({ error: "Ya estás dentro." }, { status: 400 });

  const body = (await req.json().catch(() => ({}))) as { personaId?: unknown };
  const personaId = typeof body.personaId === "string" && body.personaId ? body.personaId : null;

  if (!personaId) {
    await avisarAccesoDenegado({ nombre: v.nombre || null, email: v.email });
    return NextResponse.json({ ok: true });
  }

  const p = await prisma.persona.findUnique({ where: { id: personaId }, select: { id: true, nombre: true, apodo: true, apellidos: true } });
  if (!p) return NextResponse.json({ error: "Esa persona ya no está en el árbol." }, { status: 400 });

  // Que no se pueda llenar el correo del admin pidiendo lo mismo una y otra vez
  if (!debeAvisarDenegado(`solicitud:${v.email}:${p.id}`, Date.now())) {
    return NextResponse.json({ ok: true });
  }

  const s = crearSolicitud(v.email, p.id, Date.now(), process.env.NEXTAUTH_SECRET ?? "");
  const base = process.env.NEXTAUTH_URL ?? "http://localhost:3000";
  const enlace =
    `${base}/api/aprobar-acceso?email=${encodeURIComponent(s.email)}&persona=${encodeURIComponent(s.persona)}` +
    `&caduca=${s.caduca}&firma=${encodeURIComponent(s.firma)}`;
  if (!process.env.VERCEL) console.log(`\n[local] Enlace para aprobar a ${s.email} como ${nombreMostrado(p)}:\n${enlace}\n`);
  await avisarSolicitudAcceso({ email: s.email, persona: nombreCompleto(p), enlace });
  return NextResponse.json({ ok: true });
}
