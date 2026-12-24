import type { Prisma, PrismaClient } from "@prisma/client";
import { deYMD } from "@/lib/fechas";
import type { NivelEdicion } from "@/lib/permisos";

type Tx = Omit<PrismaClient, "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends">;

function texto(v: unknown, max = 200): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim().slice(0, max);
  return t || null;
}

function idONull(v: unknown): string | null {
  return typeof v === "string" && v ? v : null;
}

export type DatosPersona = {
  datos: Prisma.PersonaUncheckedUpdateInput;
  parejaId?: string | null; // undefined = no tocar
  casados?: boolean; // undefined = no tocar
  error?: string;
};

// Lee lo que manda el formulario de una persona, según quién edita (ver
// nivelEdicion en lib/permisos.ts):
//  - "propio": contacto, foto, mote, "sobre mí", avisos y si está casado/a.
//  - "familiar" (su pareja o sus hijos): lo mismo + nombre, apellidos, email
//    para entrar y fecha de fallecimiento.
//  - "admin": todo, también relaciones y "uno de los 5".
// Los campos que no vienen en el body no se tocan.
// Los emails (el de entrar y el de avisos, que también sirve para entrar)
// de alguien que ya puede entrar solo los cambia esa persona o el admin
// (`tocarEmails`); si no, se ignoran: así nadie puede poner su propio correo
// en la ficha de otro y entrar como él.
export function leerDatosPersona(
  body: Record<string, unknown>,
  { nivel, idPropio, tocarEmails = true }: { nivel: NivelEdicion; idPropio?: string; tocarEmails?: boolean }
): DatosPersona {
  const admin = nivel === "admin";
  const datos: Prisma.PersonaUncheckedUpdateInput = {};
  const tiene = (k: string) =>
    Object.prototype.hasOwnProperty.call(body, k) && (tocarEmails || !/^(email|emailAvisos|avisosEmail)$/.test(k));
  const emailValido = (e: string | null) => !e || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

  if (tiene("apodo")) datos.apodo = texto(body.apodo, 60);
  if (tiene("telefono")) datos.telefono = texto(body.telefono, 30);
  if (tiene("lugarNacimiento")) datos.lugarNacimiento = texto(body.lugarNacimiento, 120);
  if (tiene("sobreMi")) datos.sobreMi = texto(body.sobreMi, 3000);
  if (tiene("fechaNacimiento")) datos.fechaNacimiento = deYMD(body.fechaNacimiento as string);
  if (tiene("avisosEmail")) datos.avisosEmail = body.avisosEmail !== false;
  if (tiene("emailAvisos")) {
    const e = texto(body.emailAvisos, 200)?.toLowerCase() ?? null;
    if (!emailValido(e)) return { datos, error: "El otro email no es válido." };
    datos.emailAvisos = e;
  }
  if (tiene("fotoUrl")) {
    const u = body.fotoUrl;
    datos.fotoUrl = typeof u === "string" && /^https:\/\//.test(u) ? u : null;
  }

  let parejaId: string | null | undefined;
  // Casados: cualquiera que pueda editar la ficha (se guarda para los dos).
  const casados: boolean | undefined = tiene("casados") ? body.casados === true : undefined;
  if (nivel !== "propio") {
    if (tiene("nombre")) {
      const n = texto(body.nombre, 80);
      if (!n) return { datos, error: "El nombre es obligatorio." };
      datos.nombre = n;
    }
    if (tiene("apellidos")) datos.apellidos = texto(body.apellidos, 120);
    if (tiene("email")) {
      const e = texto(body.email, 200)?.toLowerCase() ?? null;
      if (!emailValido(e)) return { datos, error: "El email no es válido." };
      datos.email = e;
    }
    if (tiene("fechaFallecimiento")) datos.fechaFallecimiento = deYMD(body.fechaFallecimiento as string);
  }
  if (admin) {
    if (tiene("esNucleo")) datos.esNucleo = body.esNucleo === true;
    if (tiene("progenitor1Id")) datos.progenitor1Id = idONull(body.progenitor1Id);
    if (tiene("progenitor2Id")) datos.progenitor2Id = idONull(body.progenitor2Id);
    if (tiene("parejaId")) parejaId = idONull(body.parejaId);

    if (idPropio && [datos.progenitor1Id, datos.progenitor2Id, parejaId].includes(idPropio)) {
      return { datos, error: "Una persona no puede ser su propio padre/madre ni su propia pareja." };
    }
    if (datos.progenitor1Id && datos.progenitor1Id === datos.progenitor2Id) {
      return { datos, error: "Los dos progenitores no pueden ser la misma persona." };
    }
  }

  return { datos, parejaId, casados };
}

// La pareja se guarda en los dos lados (A→B y B→A). Al cambiarla hay que
// soltar también a las parejas anteriores de los dos (que dejan de constar
// como casados). Una pareja nueva empieza como "no casados" hasta que se
// marque (ver marcarCasados).
export async function cambiarPareja(tx: Tx, id: string, nueva: string | null) {
  const actual = await tx.persona.findUnique({ where: { id }, select: { parejaId: true } });
  if (!actual) return;
  if (actual.parejaId === nueva) return;
  if (actual.parejaId) {
    await tx.persona.updateMany({
      where: { id: actual.parejaId, parejaId: id },
      data: { parejaId: null, casados: false },
    });
  }
  if (nueva) {
    const otra = await tx.persona.findUnique({ where: { id: nueva }, select: { parejaId: true } });
    if (!otra) throw new Error("La pareja elegida no existe.");
    if (otra.parejaId && otra.parejaId !== id) {
      await tx.persona.updateMany({
        where: { id: otra.parejaId, parejaId: nueva },
        data: { parejaId: null, casados: false },
      });
    }
    await tx.persona.update({ where: { id: nueva }, data: { parejaId: id, casados: false } });
  }
  await tx.persona.update({ where: { id }, data: { parejaId: nueva, casados: false } });
}

// "Casados" se guarda igual en los dos de la pareja. Sin pareja, nunca.
export async function marcarCasados(tx: Tx, id: string, casados: boolean) {
  const p = await tx.persona.findUnique({ where: { id }, select: { parejaId: true } });
  if (!p) return;
  const valor = casados && !!p.parejaId;
  await tx.persona.update({ where: { id }, data: { casados: valor } });
  if (p.parejaId) await tx.persona.updateMany({ where: { id: p.parejaId, parejaId: id }, data: { casados: valor } });
}

// "Añadir padre/madre" desde la ficha de alguien: la persona recién creada
// pasa a ser progenitor de `hijoId` (en el hueco que tenga libre), y también
// de sus hermanos de padre y madre (los que tienen exactamente los mismos
// progenitores), para que sigan siendo hermanos.
export async function ponerComoProgenitor(tx: Tx, nuevoId: string, hijoId: string) {
  const hijo = await tx.persona.findUnique({
    where: { id: hijoId },
    select: { progenitor1Id: true, progenitor2Id: true },
  });
  if (!hijo) throw new Error("Esa persona ya no está en el árbol.");
  const hueco = !hijo.progenitor1Id ? "progenitor1Id" : !hijo.progenitor2Id ? "progenitor2Id" : null;
  if (!hueco) throw new Error("Ya tiene padre y madre en el árbol.");
  await tx.persona.updateMany({
    where: { progenitor1Id: hijo.progenitor1Id, progenitor2Id: hijo.progenitor2Id, ...(hijo.progenitor1Id || hijo.progenitor2Id ? {} : { id: hijoId }) },
    data: { [hueco]: nuevoId },
  });
}

// Antes de guardar: ¿alguno de los emails nuevos ya lo usa otra persona
// (para entrar o de avisos)? Devuelve el mensaje de error o null.
export async function comprobarEmailsLibres(
  tx: Tx,
  datos: Prisma.PersonaUncheckedUpdateInput,
  personaId: string | null
): Promise<string | null> {
  const nuevos = [datos.email, datos.emailAvisos].filter((e): e is string => typeof e === "string" && !!e);
  if (nuevos.length === 0) return null;
  const otros = await tx.persona.findFirst({
    where: {
      ...(personaId ? { id: { not: personaId } } : {}),
      OR: [{ email: { in: nuevos } }, { emailAvisos: { in: nuevos } }],
    },
    select: { nombre: true, apodo: true },
  });
  return otros ? `Ese email ya lo usa ${otros.apodo || otros.nombre}: un email solo puede ser de una persona.` : null;
}

export function esErrorEmailRepetido(e: unknown): boolean {
  return (e as { code?: string })?.code === "P2002";
}
