import { PrismaAdapter } from "@next-auth/prisma-adapter";
import type { AuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import EmailProvider from "next-auth/providers/email";
import { prisma } from "@/lib/prisma";
import { esEmailAdmin } from "@/lib/admins";
import { avisarPrimeraEntrada, enviarEnlaceAcceso } from "@/lib/email";

// La persona del árbol que corresponde a un email: el email con el que
// entra o, si no, su email de avisos ("otro email"). Un email solo puede
// servir para una persona (lo garantiza la API al guardarlos).
export async function personaPorEmail(email: string) {
  const e = email.toLowerCase();
  if (!e) return null;
  const sel = { id: true, esNucleo: true, nombre: true, apodo: true } as const;
  return (
    (await prisma.persona.findUnique({ where: { email: e }, select: sel })) ??
    (await prisma.persona.findFirst({ where: { emailAvisos: e }, select: sel }))
  );
}

export const authOptions: AuthOptions = {
  adapter: PrismaAdapter(prisma),
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      // Si alguien entró primero con el enlace por email y luego usa Google
      // con la misma dirección (o al revés), que sea la misma cuenta en vez
      // de dar error. Es seguro: Google ya verifica que el email es suyo.
      allowDangerousEmailAccountLinking: true,
    }),
    // Entrar sin cuenta de Google (como en la Quiniela): se escribe el email
    // y llega un enlace de un solo uso que caduca en 24 h. Sin contraseñas.
    EmailProvider({
      from: process.env.GMAIL_USER,
      maxAge: 24 * 60 * 60,
      sendVerificationRequest: ({ identifier, url }) => enviarEnlaceAcceso(identifier, url),
    }),
  ],
  session: { strategy: "database" },
  // Página propia para entrar (Google o enlace por email), también para el
  // "revisa tu correo" y para los errores (enlace caducado...).
  pages: {
    signIn: "/entrar",
    verifyRequest: "/entrar?enviado=1",
    error: "/entrar",
  },
  callbacks: {
    // Puede entrar cualquiera con un email verificado (por Google o por el
    // enlace): quien no es de la familia queda "pendiente" y solo ve la
    // página "¿Quién eres?" hasta que el admin lo apruebe (ver lib/sesion.ts
    // y app/quien-eres). Nada de la familia es visible mientras tanto.
    async signIn({ user }) {
      return !!user.email;
    },
    async session({ session, user }) {
      if (session.user) {
        const email = (user.email ?? "").toLowerCase();
        const persona = await personaPorEmail(email);
        session.user.id = user.id;
        session.user.isAdmin = esEmailAdmin(email);
        session.user.personaId = persona?.id ?? null;
        session.user.esNucleo = persona?.esNucleo ?? false;
        session.user.nombreFamilia = persona ? persona.apodo?.trim() || persona.nombre : null;
        // Ha entrado, pero todavía no sabemos quién es de la familia
        session.user.pendiente = !persona && !session.user.isAdmin;
      }
      return session;
    },
  },
  events: {
    // La primera vez que alguien del árbol entra en la app → aviso al
    // admin. "Primera vez" es por persona: si ya había entrado con su otro
    // email (Gmail y Hotmail, por ejemplo), no se vuelve a avisar. Los
    // emails desconocidos ya avisan por su cuenta desde "¿Quién eres?".
    async signIn({ user, account, isNewUser }) {
      try {
        const email = (user.email ?? "").toLowerCase();
        if (!isNewUser || !email || esEmailAdmin(email)) return;
        const persona = await personaPorEmail(email);
        if (!persona) return;
        const ficha = await prisma.persona.findUnique({
          where: { id: persona.id },
          select: { email: true, emailAvisos: true },
        });
        const suyos = [ficha?.email, ficha?.emailAvisos].filter((e): e is string => !!e && e.toLowerCase() !== email);
        if (suyos.length) {
          const antes = await prisma.user.count({ where: { email: { in: suyos, mode: "insensitive" } } });
          if (antes > 0) return;
        }
        const nombre = persona.apodo?.trim() || persona.nombre;
        await avisarPrimeraEntrada(nombre, email, account?.provider === "google" ? "google" : "email");
      } catch (e) {
        console.error("No se pudo avisar de la primera entrada:", e);
      }
    },
  },
};
