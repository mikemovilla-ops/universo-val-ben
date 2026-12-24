import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cargarFamilia, noAutorizado, viewerApi } from "@/lib/sesion";
import { puedeAnadirPersona, puedeAnadirProgenitorDe } from "@/lib/permisos";
import {
  cambiarPareja,
  comprobarEmailsLibres,
  esErrorEmailRepetido,
  leerDatosPersona,
  marcarCasados,
  ponerComoProgenitor,
} from "@/lib/personas";

function idONull(v: unknown): string | null {
  return typeof v === "string" && v ? v : null;
}

// Añadir una persona al árbol.
//  - El admin: a cualquiera, con cualquier relación.
//  - Los demás, su núcleo: su pareja, sus hijos, o el padre/madre de sí
//    mismos o de un ancestro suyo (hijoDe: "Añadir padre/madre").
export async function POST(req: Request) {
  const v = await viewerApi();
  if (v instanceof NextResponse) return v;

  const body = (await req.json()) as Record<string, unknown>;
  if (!body.nombre) return NextResponse.json({ error: "El nombre es obligatorio." }, { status: 400 });

  const familia = await cargarFamilia();
  const hijoDe = idONull(body.hijoDe);
  const rel = {
    progenitor1Id: idONull(body.progenitor1Id),
    progenitor2Id: idONull(body.progenitor2Id),
    parejaId: idONull(body.parejaId),
  };

  if (hijoDe) {
    if (!familia.get(hijoDe)) return NextResponse.json({ error: "Esa persona ya no está en el árbol." }, { status: 400 });
    if (!puedeAnadirProgenitorDe(v, hijoDe, familia)) return noAutorizado();
    // El padre/madre nuevo no lleva padres; como pareja, como mucho el otro
    // progenitor que ya tenga (si está sin pareja).
    if (!v.isAdmin) {
      const otros = familia.progenitores(hijoDe);
      const parejaOk = !rel.parejaId || (otros.includes(rel.parejaId) && !familia.pareja(rel.parejaId));
      if (rel.progenitor1Id || rel.progenitor2Id || !parejaOk) return noAutorizado();
    }
  } else if (!puedeAnadirPersona(v, rel, familia)) {
    return noAutorizado("Solo puedes añadir a tu pareja, a tus hijos o a tus padres y abuelos.");
  }

  const { datos, parejaId, casados, error } = leerDatosPersona(body, { nivel: v.isAdmin ? "admin" : "familiar" });
  if (error) return NextResponse.json({ error }, { status: 400 });
  // Las relaciones de quien no es admin, ya comprobadas arriba
  let parejaFinal = parejaId;
  if (!v.isAdmin) {
    datos.progenitor1Id = rel.progenitor1Id;
    datos.progenitor2Id = rel.progenitor2Id;
    parejaFinal = rel.parejaId;
  }

  try {
    const ocupado = await comprobarEmailsLibres(prisma, datos, null);
    if (ocupado) return NextResponse.json({ error: ocupado }, { status: 400 });
    const persona = await prisma.$transaction(async (tx) => {
      const p = await tx.persona.create({ data: datos as Parameters<typeof tx.persona.create>[0]["data"] });
      if (parejaFinal) await cambiarPareja(tx, p.id, parejaFinal);
      if (casados) await marcarCasados(tx, p.id, true);
      if (hijoDe) await ponerComoProgenitor(tx, p.id, hijoDe);
      return p;
    });
    return NextResponse.json({ id: persona.id });
  } catch (e) {
    if (esErrorEmailRepetido(e)) {
      return NextResponse.json({ error: "Ya hay otra persona con ese email." }, { status: 400 });
    }
    if (e instanceof Error && /árbol|padre y madre/.test(e.message)) {
      return NextResponse.json({ error: e.message }, { status: 400 });
    }
    throw e;
  }
}
