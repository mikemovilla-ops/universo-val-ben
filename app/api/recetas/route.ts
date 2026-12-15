import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cargarFamilia, noAutorizado, viewerApi } from "@/lib/sesion";
import { puedeEscribirRecetaNueva, puedePedirRecetas } from "@/lib/permisos";
import { nombreMostrado } from "@/lib/familia";
import { avisarRecetaPedida } from "@/lib/email";

// Dos formas de crear una receta:
//  - accion "pedir": alguien la pide a una o varias personas (sus
//    ancestros, tíos o hermanos) → va a "Pedidas" y se les avisa a ellas y al
//    admin. Cualquiera de ellas puede escribirla.
//  - accion "escribir": cualquiera de la familia comparte una receta suya
//    sin que nadie se la pida → directamente "escribiéndose", sin aviso.
export async function POST(req: Request) {
  const v = await viewerApi();
  if (v instanceof NextResponse) return v;

  const body = (await req.json()) as Record<string, unknown>;
  const titulo = typeof body.titulo === "string" ? body.titulo.trim().slice(0, 200) : "";
  if (!titulo) return NextResponse.json({ error: "Escribe qué receta es." }, { status: 400 });

  if (body.accion === "escribir") {
    if (!puedeEscribirRecetaNueva(v)) return noAutorizado();
    const r = await prisma.receta.create({
      data: { titulo, estado: "EN_CURSO", redactorId: v.personaId, empezadaAt: new Date() },
    });
    return NextResponse.json({ id: r.id });
  }

  if (!puedePedirRecetas(v)) return noAutorizado();
  const nota = typeof body.nota === "string" ? body.nota.trim().slice(0, 1000) || null : null;

  // A quién se la pide: solo sus hermanos y ancestros (un admin que todavía
  // no está en el árbol puede pedírsela a cualquiera).
  const elegidos = [
    ...new Set((Array.isArray(body.destinatarios) ? body.destinatarios : []).filter((x): x is string => typeof x === "string")),
  ];
  if (elegidos.length === 0) return NextResponse.json({ error: "Elige a quién se la pides." }, { status: 400 });
  const familia = await cargarFamilia();
  const permitidos = v.personaId
    ? new Set(familia.aQuienPuedePedir(v.personaId))
    : new Set(familia.todos().map((p) => p.id));
  if (elegidos.some((id) => !permitidos.has(id))) {
    return NextResponse.json(
      { error: "Solo puedes pedírsela a tus padres, abuelos, bisabuelos, tíos o hermanos." },
      { status: 400 }
    );
  }

  const r = await prisma.receta.create({
    data: {
      titulo,
      nota,
      estado: "PEDIDA",
      pedidaPorId: v.personaId,
      destinatarios: { connect: elegidos.map((id) => ({ id })) },
    },
    include: { destinatarios: { select: { id: true, nombre: true, apodo: true } } },
  });
  await avisarRecetaPedida({
    id: r.id,
    titulo,
    nota,
    pedidaPor: v.nombre || "Alguien",
    destinatarios: r.destinatarios.map((d) => ({ id: d.id, nombre: nombreMostrado(d) })),
  });
  return NextResponse.json({ id: r.id });
}
