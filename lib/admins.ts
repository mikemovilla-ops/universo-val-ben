// Los emails de ADMIN_EMAILS (separados por comas) gestionan la familia:
// añadir personas, relaciones, fotos de perfil... Va en su propio archivo
// porque lo usan tanto lib/auth.ts como lib/email.ts (y auth usa email).
export const ADMIN_EMAILS = (process.env.ADMIN_EMAILS ?? "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

export function esEmailAdmin(email: string | null | undefined): boolean {
  return !!email && ADMIN_EMAILS.includes(email.toLowerCase());
}
