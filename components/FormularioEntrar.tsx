"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";

// Entrar con Google o con un enlace al email (como en la Quiniela).
export default function FormularioEntrar({ volverA = "/" }: { volverA?: string }) {
  const [email, setEmail] = useState("");
  const [enviando, setEnviando] = useState(false);
  // Solo rutas de la propia app (que nadie use esto para mandar a otra web)
  const callbackUrl = volverA.startsWith("/") && !volverA.startsWith("//") ? volverA : "/";

  return (
    <div className="space-y-5">
      <button onClick={() => signIn("google", { callbackUrl })} className="boton w-full text-lg py-3">
        Entrar con Google
      </button>

      <div className="flex items-center gap-3 text-xs text-crema/40">
        <span className="h-px flex-1 bg-crema/15" /> o, si no tienes cuenta de Google <span className="h-px flex-1 bg-crema/15" />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!email.trim()) return;
          setEnviando(true);
          signIn("email", { email: email.trim(), callbackUrl });
        }}
        className="space-y-2"
      >
        <label className="block">
          <span className="etiqueta-campo">Tu email (Hotmail, Yahoo, el que uses)</span>
          <input
            type="email"
            required
            className="campo"
            placeholder="tunombre@hotmail.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
          />
        </label>
        <button type="submit" disabled={enviando} className="boton-secundario w-full py-3">
          {enviando ? "Enviando…" : "✉️ Mandarme un enlace para entrar"}
        </button>
        <p className="text-xs text-crema/45">
          Te llega un correo con un botón: lo pulsas y entras. Sin contraseñas. El enlace sirve una vez y caduca en 24 horas.
        </p>
      </form>
    </div>
  );
}
