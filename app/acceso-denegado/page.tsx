import { redirect } from "next/navigation";

// Antigua página de error al entrar: ahora todo eso está en /entrar.
export default function AccesoDenegado({ searchParams }: { searchParams: { error?: string } }) {
  redirect(searchParams.error ? `/entrar?error=${encodeURIComponent(searchParams.error)}` : "/entrar");
}
