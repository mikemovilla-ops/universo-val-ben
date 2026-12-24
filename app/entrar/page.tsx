import Link from "next/link";
import { redirect } from "next/navigation";
import { getViewerReal } from "@/lib/sesion";
import Logo from "@/components/Logo";
import FormularioEntrar from "@/components/FormularioEntrar";

export const dynamic = "force-dynamic";

// Mensajes de NextAuth (?error=...) en cristiano
const ERRORES: Record<string, string> = {
  Verification: "Ese enlace ya se ha usado o ha caducado. Pide otro abajo.",
  EmailSignin: "No hemos podido mandarte el correo. Inténtalo otra vez dentro de un rato.",
  OAuthAccountNotLinked: "Ese email ya se usó para entrar de otra forma. Prueba con el enlace por email.",
  AccessDenied: "No se ha podido entrar con ese email.",
};

// Página para entrar: con Google o con un enlace al email. También es
// donde NextAuth manda el "revisa tu correo" (?enviado=1) y los errores.
export default async function Entrar({
  searchParams,
}: {
  searchParams: { enviado?: string; error?: string; callbackUrl?: string };
}) {
  // A dónde volver después de entrar (p. ej. el enlace de aprobar a alguien)
  const volverA =
    searchParams.callbackUrl && searchParams.callbackUrl.startsWith("/") && !searchParams.callbackUrl.startsWith("//")
      ? searchParams.callbackUrl
      : "/";
  const v = await getViewerReal();
  if (v) redirect(v.pendiente ? "/quien-eres" : volverA);

  return (
    <div className="max-w-md mx-auto px-4 py-10 space-y-6">
      <div className="text-center space-y-3">
        <Logo size={110} className="mx-auto shadow-lg shadow-black/40" />
        <h1 className="font-display text-3xl">
          Entrar en Universo <span className="text-mielbrillante">Val-Ben</span>
        </h1>
      </div>

      {searchParams.enviado ? (
        <div className="card p-6 text-center space-y-3">
          <p className="text-4xl">📬</p>
          <h2 className="font-display text-xl">Revisa tu correo</h2>
          <p className="text-crema/75">
            Te hemos mandado un enlace para entrar. Ábrelo desde este mismo móvil u ordenador y pulsa el botón.
          </p>
          <p className="text-sm text-crema/50">
            ¿No llega? Mira en <strong>Correo no deseado</strong>. Puede tardar un par de minutos.
          </p>
          <Link href="/entrar" className="inline-block text-sm text-mielbrillante underline">
            Probar otra vez
          </Link>
        </div>
      ) : (
        <div className="card p-6 space-y-4">
          {searchParams.error && (
            <p className="rounded-xl border border-coral/40 bg-coral/10 p-3 text-sm text-coral">
              {ERRORES[searchParams.error] ?? "No se ha podido entrar. Inténtalo otra vez."}
            </p>
          )}
          <FormularioEntrar volverA={volverA} />
        </div>
      )}

      <p className="text-center text-xs text-crema/40">
        Es la app privada de la familia: si eres de la familia y es tu primera vez, te preguntaremos quién eres.
      </p>
    </div>
  );
}
