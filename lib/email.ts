import nodemailer from "nodemailer";
import { prisma } from "@/lib/prisma";
import { ADMIN_EMAILS } from "@/lib/admins";

// Envío por Gmail SMTP (contraseña de aplicación, ver README). Sin
// credenciales (p.ej. en local) no se envía nada, pero no rompe la acción
// que lo dispara — el email es un aviso, nunca debe bloquear nada.
const transporter =
  process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD
    ? nodemailer.createTransport({
        service: "gmail",
        auth: {
          user: process.env.GMAIL_USER,
          pass: process.env.GMAIL_APP_PASSWORD,
        },
      })
    : null;

// Los títulos y notas de las recetas son texto libre: se escapan antes de
// meterlos en el HTML del correo.
export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Une y limpia destinatarios (sin repetidos, sin mayúsculas). Fuera de
// producción solo les llega a los admins, para no mandar correos a la
// familia mientras se prueba en local o en una preview de Vercel.
export function destinatariosFinales(
  familia: string[],
  admins: string[],
  enProduccion: boolean
): string[] {
  const lista = enProduccion ? [...familia, ...admins] : admins;
  return [...new Set(lista.map((e) => e.trim().toLowerCase()).filter(Boolean))];
}

// Emails de avisos de unas personas concretas (las que no los han
// desactivado en "Mis datos"; el de avisos si han puesto otro, si no el de
// Google).
async function emailsDePersonas(ids: string[]): Promise<string[]> {
  if (ids.length === 0) return [];
  const personas = await prisma.persona.findMany({
    where: { id: { in: ids }, avisosEmail: true },
    select: { email: true, emailAvisos: true },
  });
  return personas.map((p) => p.emailAvisos || p.email).filter((e): e is string => !!e);
}

const enProduccion = () => process.env.VERCEL_ENV === "production";
const urlApp = () => process.env.NEXTAUTH_URL ?? "http://localhost:3000";

// En local (fuera de Vercel) no se manda ningún email, ni siquiera a los
// admins: solo se apunta en la consola lo que se habría enviado.
const enLocal = () => !process.env.VERCEL;

async function enviar(destinatarios: string[], asunto: string, texto: string, html: string) {
  if (enLocal()) {
    console.log(`[email desactivado en local] "${asunto}" → ${destinatarios.join(", ") || "(nadie)"}`);
    return;
  }
  if (!transporter || destinatarios.length === 0) return;
  try {
    await transporter.sendMail({
      from: `"Universo Val-Ben" <${process.env.GMAIL_USER}>`,
      bcc: destinatarios,
      subject: asunto,
      text: texto,
      html,
    });
  } catch (e) {
    console.error(`No se pudo enviar el aviso "${asunto}":`, e);
  }
}

// Alguien que no está dado de alta ha intentado entrar → solo a los
// admins, con un enlace que abre "Añadir a la familia" con su email y
// nombre ya puestos. Para no llenar el correo si lo intenta varias veces
// seguidas, como mucho un aviso cada 6 horas por email (en memoria: en
// Vercel cada servidor lleva su propia cuenta, así que en el peor caso
// puede llegar alguno repetido, pero nunca uno por intento).
const ultimoAvisoDenegado = new Map<string, number>();
const ESPERA_AVISO_DENEGADO = 6 * 60 * 60 * 1000;

export function debeAvisarDenegado(email: string, ahora: number, registro = ultimoAvisoDenegado): boolean {
  const ultimo = registro.get(email);
  if (ultimo !== undefined && ahora - ultimo < ESPERA_AVISO_DENEGADO) return false;
  registro.set(email, ahora);
  return true;
}

export async function avisarAccesoDenegado(intento: { nombre: string | null; email: string }) {
  if (!debeAvisarDenegado(intento.email, Date.now())) return;
  const dest = destinatariosFinales([], ADMIN_EMAILS, enProduccion());
  const quien = intento.nombre || intento.email;
  const enlace =
    `${urlApp()}/familia/nueva?email=${encodeURIComponent(intento.email)}` +
    (intento.nombre ? `&nombre=${encodeURIComponent(intento.nombre)}` : "");
  await enviar(
    dest,
    `🚪 ${quien} ha intentado entrar en Universo Val-Ben`,
    `${quien} (${intento.email}) ha entrado con un email que no está en la familia y dice que no está en el árbol.\n\n` +
      `Si es de la familia, añádele (con el email ya puesto) en: ${enlace}\n` +
      `Si en realidad ya está en el árbol, pon este email como "otro email" (email de avisos) en su ficha y podrá entrar con él.\n\n` +
      `Si no sabes quién es, no hagas nada: no puede ver nada de la app.`,
    `<p><strong>${escapeHtml(quien)}</strong> (${escapeHtml(intento.email)}) ha entrado con un email que no está en la familia y dice que no está en el árbol.</p>` +
      `<p>Si es de la familia, <a href="${enlace}">añádele aquí</a> (con el email ya puesto).</p>` +
      `<p>Si en realidad ya está en el árbol, pon este email como <strong>"otro email"</strong> (email de avisos) en su ficha y podrá entrar con él.</p>` +
      `<p style="color:#666">Si no sabes quién es, no hagas nada: no puede ver nada de la app.</p>`
  );
}

// Enlace para entrar sin cuenta de Google (proveedor "email" de NextAuth,
// ver lib/auth.ts), como en la Quiniela. Si falla, SÍ da error (NextAuth se
// lo dice a quien lo pidió). En local no se envía: el enlace sale en la
// consola de `npm run dev` para poder probarlo.
export async function enviarEnlaceAcceso(email: string, url: string) {
  if (enLocal()) {
    console.log(`\n[email desactivado en local] Enlace para entrar como ${email}:\n${url}\n`);
    return;
  }
  if (!transporter) throw new Error("El envío de emails no está configurado.");
  await transporter.sendMail({
    from: `"Universo Val-Ben" <${process.env.GMAIL_USER}>`,
    to: email,
    subject: "🔑 Tu enlace para entrar en Universo Val-Ben",
    text: `Pulsa este enlace para entrar en Universo Val-Ben (sirve una vez y caduca en 24 horas):\n\n${url}\n\nSi no lo has pedido tú, no hagas nada.`,
    html:
      `<p>Pulsa el botón para entrar en <strong>Universo Val-Ben</strong>:</p>` +
      `<p><a href="${url}" style="display:inline-block;background:#7F0A1E;color:#FBEFD9;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:bold">Entrar en Universo Val-Ben</a></p>` +
      `<p style="color:#666">Sirve una sola vez y caduca en 24 horas. Si no lo has pedido tú, no hagas nada.</p>`,
  });
}

// Alguien ha entrado con un email que la app no conoce y dice que es una
// persona del árbol → a los admins, con un enlace (firmado) para aprobarlo.
export async function avisarSolicitudAcceso(s: { email: string; persona: string; enlace: string }) {
  const dest = destinatariosFinales([], ADMIN_EMAILS, enProduccion());
  await enviar(
    dest,
    `🙋 ${s.email} dice que es ${s.persona}`,
    `Alguien ha entrado en Universo Val-Ben con ${s.email} y dice que es ${s.persona}.\n\n` +
      `Si es así, apruébalo aquí (tienes que haber entrado como admin): ${s.enlace}\n` +
      `Ese email quedará como "otro email" en su ficha y podrá entrar con él.\n\n` +
      `Si no es así, no hagas nada: no puede ver nada de la app.`,
    `<p>Alguien ha entrado en Universo Val-Ben con <strong>${escapeHtml(s.email)}</strong> y dice que es <strong>${escapeHtml(s.persona)}</strong>.</p>` +
      `<p><a href="${s.enlace}" style="display:inline-block;background:#7F0A1E;color:#FBEFD9;padding:10px 18px;border-radius:10px;text-decoration:none;font-weight:bold">Sí, es ${escapeHtml(s.persona)}: aprobar</a></p>` +
      `<p style="color:#666">Ese email quedará como "otro email" en su ficha y podrá entrar con él. Si no es así, no hagas nada: no puede ver nada de la app. El enlace caduca en 7 días.</p>`
  );
}

// El admin ha aprobado una solicitud → a esa persona, para que sepa que ya
// puede entrar.
export async function avisarAccesoAprobado(email: string, nombre: string) {
  const url = urlApp();
  await enviar(
    [email],
    "✅ Ya puedes entrar en Universo Val-Ben",
    `¡Hola, ${nombre}! Ya puedes entrar en Universo Val-Ben con este email: ${url}`,
    `<p>¡Hola, ${escapeHtml(nombre)}! Ya puedes entrar en <strong>Universo Val-Ben</strong> con este email.</p><p><a href="${url}">Entrar</a></p>`
  );
}

// Alguien del árbol entra por primera vez en la app → a los admins, para
// enterarse de quién ya la usa.
export async function avisarPrimeraEntrada(nombre: string, email: string, como: "google" | "email") {
  const dest = destinatariosFinales([], ADMIN_EMAILS, enProduccion());
  const via = como === "google" ? "con Google" : "con el enlace por email";
  await enviar(
    dest,
    `👋 ${nombre} ha entrado por primera vez`,
    `${nombre} ha entrado por primera vez en Universo Val-Ben (${via}, con ${email}).\n\n${urlApp()}`,
    `<p><strong>${escapeHtml(nombre)}</strong> ha entrado por primera vez en <strong>Universo Val-Ben</strong> (${via}, con ${escapeHtml(email)}).</p><p><a href="${urlApp()}">Abrir la app</a></p>`
  );
}

// Buzón de sugerencias (/sugerencias) → solo a los admins. A diferencia de
// los demás avisos, si en producción no se puede enviar SÍ da error: quien
// la escribe tiene que saber que no ha llegado (como en la Quiniela).
export async function enviarSugerencia(autor: { nombre: string; email: string | null }, texto: string) {
  const dest = destinatariosFinales([], ADMIN_EMAILS, enProduccion());
  const asunto = `💡 Sugerencia de ${autor.nombre} para Universo Val-Ben`;
  if (enLocal()) {
    console.log(`[email desactivado en local] "${asunto}" → ${dest.join(", ")}\n${texto}`);
    return;
  }
  if (!transporter) throw new Error("El envío de emails no está configurado. Avisa al administrador de otra forma.");
  if (dest.length === 0) throw new Error("No hay ningún administrador al que mandársela.");
  await transporter.sendMail({
    from: `"Universo Val-Ben" <${process.env.GMAIL_USER}>`,
    to: dest,
    replyTo: autor.email ?? undefined,
    subject: asunto,
    text: `${autor.nombre}${autor.email ? ` (${autor.email})` : ""} ha mandado esta sugerencia:\n\n${texto}\n\nPuedes contestarle respondiendo a este correo.`,
    html: `<p><strong>${escapeHtml(autor.nombre)}</strong>${autor.email ? ` (${escapeHtml(autor.email)})` : ""} ha mandado esta sugerencia:</p><blockquote style="border-left:3px solid #A9B84E;margin:0;padding:8px 12px;white-space:pre-wrap">${escapeHtml(texto)}</blockquote><p style="color:#666">Puedes contestarle respondiendo a este correo.</p>`,
  });
}

// Una sugerencia cada 30 minutos por persona (en memoria del servidor: en
// Vercel cada servidor lleva su cuenta, pero para una familia basta y así
// no hace falta guardar nada en la base de datos).
const ultimaSugerencia = new Map<string, number>();
const ESPERA_SUGERENCIA = 30 * 60 * 1000;

// Minutos que le faltan para poder mandar otra (0 = puede). Si puede, se
// apunta ya como enviada.
export function minutosParaOtraSugerencia(clave: string, ahora: number, registro = ultimaSugerencia): number {
  const ultima = registro.get(clave);
  if (ultima !== undefined && ahora - ultima < ESPERA_SUGERENCIA) {
    return Math.ceil((ESPERA_SUGERENCIA - (ahora - ultima)) / 60000);
  }
  registro.set(clave, ahora);
  return 0;
}

export function olvidarSugerencia(clave: string, registro = ultimaSugerencia) {
  registro.delete(clave);
}

// Alguien ha pedido una receta → a quienes se la ha pedido y al admin.
export async function avisarRecetaPedida(receta: {
  id: string;
  titulo: string;
  nota: string | null;
  pedidaPor: string;
  destinatarios: { id: string; nombre: string }[];
}) {
  const dest = destinatariosFinales(
    await emailsDePersonas(receta.destinatarios.map((d) => d.id)),
    ADMIN_EMAILS,
    enProduccion()
  );
  const enlace = `${urlApp()}/recetas/${receta.id}`;
  const t = escapeHtml(receta.titulo);
  const q = escapeHtml(receta.pedidaPor);
  const varios = receta.destinatarios.length > 1;
  const aQuien = receta.destinatarios.map((d) => d.nombre).join(", ");
  await enviar(
    dest,
    `🍲 ${receta.pedidaPor} ${varios ? "os" : "te"} pide una receta: ${receta.titulo}`,
    `${receta.pedidaPor} ha pedido la receta "${receta.titulo}" a: ${aQuien}.${receta.nota ? `\n\nNota: ${receta.nota}` : ""}\n\nCuando puedas, entra en ${enlace} y pulsa "Empezar a escribirla"${varios ? " (la puede escribir cualquiera de vosotros)" : ""}.`,
    `<p><strong>${q}</strong> ha pedido la receta <strong>${t}</strong> a: ${escapeHtml(aQuien)}.</p>${
      receta.nota ? `<p><em>${escapeHtml(receta.nota)}</em></p>` : ""
    }<p>Cuando puedas, <a href="${enlace}">entra aquí</a> y pulsa <strong>"Empezar a escribirla"</strong>${
      varios ? " (la puede escribir cualquiera de vosotros)" : ""
    }.</p>`
  );
}

// Una receta está terminada → a quien la pidió y al admin.
export async function avisarRecetaLista(receta: {
  id: string;
  titulo: string;
  redactor: string;
  pedidaPorId: string | null;
}) {
  const dest = destinatariosFinales(
    await emailsDePersonas(receta.pedidaPorId ? [receta.pedidaPorId] : []),
    ADMIN_EMAILS,
    enProduccion()
  );
  const enlace = `${urlApp()}/recetas/${receta.id}`;
  await enviar(
    dest,
    `✅ Receta lista: ${receta.titulo}`,
    `${receta.redactor} ha terminado de escribir la receta "${receta.titulo}".\n\nYa la tienes en ${enlace}`,
    `<p><strong>${escapeHtml(receta.redactor)}</strong> ha terminado de escribir la receta <strong>${escapeHtml(
      receta.titulo
    )}</strong>.</p><p><a href="${enlace}">Ver la receta</a></p>`
  );
}
