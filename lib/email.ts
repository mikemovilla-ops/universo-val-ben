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
    `${quien} (${intento.email}) ha intentado entrar con Google, pero ese email no está dado de alta en la familia.\n\n` +
      `Si es de la familia, añádele (con el email ya puesto) en: ${enlace}\n` +
      `Si ya está en el árbol, revisa que el email de su ficha sea exactamente este (un punto de más o de menos cuenta).\n` +
      `Recuerda que también tiene que estar en "Usuarios de prueba" de Google Cloud mientras la app esté en pruebas.\n\n` +
      `Si no sabes quién es, no hagas nada: no ha podido entrar.`,
    `<p><strong>${escapeHtml(quien)}</strong> (${escapeHtml(intento.email)}) ha intentado entrar con Google, pero ese email no está dado de alta en la familia.</p>` +
      `<p>Si es de la familia, <a href="${enlace}">añádele aquí</a> (con el email ya puesto).</p>` +
      `<p>Si ya está en el árbol, revisa que el email de su ficha sea <strong>exactamente</strong> este (un punto de más o de menos cuenta).</p>` +
      `<p style="color:#666">Recuerda que también tiene que estar en "Usuarios de prueba" de Google Cloud mientras la app esté en pruebas. Si no sabes quién es, no hagas nada: no ha podido entrar.</p>`
  );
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
