import { createHmac, timingSafeEqual } from "crypto";

// Solicitudes de acceso ("¿Quién eres?"): alguien entra con un email que la
// app no conoce y dice qué persona del árbol es. Al admin le llega un enlace
// para aprobarlo, firmado con NEXTAUTH_SECRET: así no hace falta guardar la
// solicitud en la base de datos, y nadie puede fabricar un enlace de
// aprobación (ni cambiar el email o la persona del enlace) sin la clave.

const DIAS_VALIDEZ = 7;

function firma(email: string, personaId: string, caduca: number, secreto: string): string {
  return createHmac("sha256", secreto).update(`${email.toLowerCase()}|${personaId}|${caduca}`).digest("base64url");
}

export function crearSolicitud(email: string, personaId: string, ahora: number, secreto: string) {
  const caduca = ahora + DIAS_VALIDEZ * 24 * 60 * 60 * 1000;
  return { email: email.toLowerCase(), persona: personaId, caduca, firma: firma(email, personaId, caduca, secreto) };
}

export function comprobarSolicitud(
  s: { email?: string | null; persona?: string | null; caduca?: string | number | null; firma?: string | null },
  ahora: number,
  secreto: string
): { ok: true; email: string; personaId: string } | { ok: false; motivo: string } {
  const caduca = Number(s.caduca);
  if (!s.email || !s.persona || !s.firma || !Number.isFinite(caduca)) return { ok: false, motivo: "El enlace está incompleto." };
  if (ahora > caduca) return { ok: false, motivo: "El enlace ha caducado (dura 7 días). Que lo vuelva a pedir." };
  const esperada = Buffer.from(firma(s.email, s.persona, caduca, secreto));
  const recibida = Buffer.from(s.firma);
  if (esperada.length !== recibida.length || !timingSafeEqual(esperada, recibida)) {
    return { ok: false, motivo: "El enlace no es válido." };
  }
  return { ok: true, email: s.email.toLowerCase(), personaId: s.persona };
}

// ¿Se puede usar este email para entrar como esta persona? No, si ya lo usa
// otra persona (como email para entrar o como email de avisos): un email
// solo puede servir para entrar como una.
export function emailOcupado(
  email: string,
  personaId: string | null,
  personas: { id: string; email: string | null; emailAvisos: string | null }[]
): boolean {
  const e = email.toLowerCase();
  return personas.some(
    (p) => p.id !== personaId && (p.email?.toLowerCase() === e || p.emailAvisos?.toLowerCase() === e)
  );
}
