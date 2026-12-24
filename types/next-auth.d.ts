import "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      isAdmin: boolean;
      // La persona del árbol que corresponde a este email (null si es un
      // admin que todavía no se ha dado de alta a sí mismo).
      personaId: string | null;
      esNucleo: boolean; // es uno de los 5
      // Ha entrado con un email que no es de nadie del árbol: solo puede ver
      // "¿Quién eres?" hasta que el admin lo apruebe.
      pendiente: boolean;
      nombreFamilia: string | null;
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
  }
}
