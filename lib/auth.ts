import { PrismaAdapter } from "@next-auth/prisma-adapter";
import type { AuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import { prisma } from "@/lib/prisma";
import { esEmailAdmin } from "@/lib/admins";
import { avisarAccesoDenegado } from "@/lib/email";

export const authOptions: AuthOptions = {
  adapter: PrismaAdapter(prisma),
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
  ],
  session: { strategy: "database" },
  // Si alguien de fuera intenta entrar, en vez de la página de error de
  // NextAuth (en inglés) se le explica qué pasa.
  pages: { error: "/acceso-denegado" },
  callbacks: {
    // Es una app privada de la familia (teléfonos, fechas de nacimiento,
    // fotos): solo entran los admins y quien esté dado de alta como persona
    // con ese email.
    async signIn({ user }) {
      const email = (user.email ?? "").toLowerCase();
      if (!email) return false;
      if (esEmailAdmin(email)) return true;
      const persona = await prisma.persona.findUnique({ where: { email }, select: { id: true } });
      if (persona) return true;
      // No está dado de alta: se avisa al admin (para que le añada, o
      // corrija su email si está mal escrito en su ficha).
      await avisarAccesoDenegado({ nombre: user.name ?? null, email });
      return false;
    },
    async session({ session, user }) {
      if (session.user) {
        const email = (user.email ?? "").toLowerCase();
        const persona = email
          ? await prisma.persona.findUnique({
              where: { email },
              select: { id: true, esNucleo: true, nombre: true, apodo: true },
            })
          : null;
        session.user.id = user.id;
        session.user.isAdmin = esEmailAdmin(email);
        session.user.personaId = persona?.id ?? null;
        session.user.esNucleo = persona?.esNucleo ?? false;
        session.user.nombreFamilia = persona ? persona.apodo?.trim() || persona.nombre : null;
      }
      return session;
    },
  },
};
