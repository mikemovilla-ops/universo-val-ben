"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { normalizar } from "@/lib/recetas";

// "¿Quién eres?": quien ha entrado con un email que la app no conoce elige
// su nombre de la lista (o "no estoy"); al admin le llega para aprobarlo.
export default function SelectorQuienEres({ personas, email }: { personas: { id: string; nombre: string }[]; email: string }) {
  const [busqueda, setBusqueda] = useState("");
  const [elegida, setElegida] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [hecho, setHecho] = useState<"solicitud" | "noEstoy" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const palabras = normalizar(busqueda).split(/\s+/).filter(Boolean);
  const visibles = personas.filter((p) => palabras.every((w) => normalizar(p.nombre).includes(w)));

  async function enviar(personaId: string | null) {
    setEnviando(true);
    setError(null);
    try {
      const res = await fetch("/api/quien-eres", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ personaId }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "No se pudo enviar.");
      setHecho(personaId ? "solicitud" : "noEstoy");
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo enviar.");
    } finally {
      setEnviando(false);
    }
  }

  if (hecho) {
    return (
      <div className="card p-6 text-center space-y-3">
        <p className="text-4xl">{hecho === "solicitud" ? "🙌" : "👋"}</p>
        <h2 className="font-display text-xl">¡Hecho!</h2>
        <p className="text-crema/75">
          {hecho === "solicitud"
            ? `Le hemos pedido al administrador que confirme que eres ${personas.find((p) => p.id === elegida)?.nombre}. Cuando lo haga te llegará un correo a ${email} y ya podrás entrar.`
            : "Le hemos avisado al administrador para que te dé de alta. Cuando lo haga, podrás entrar con este mismo email."}
        </p>
        <button onClick={() => signOut({ callbackUrl: "/" })} className="boton-secundario">
          Salir
        </button>
      </div>
    );
  }

  const nombreElegido = personas.find((p) => p.id === elegida)?.nombre;

  return (
    <div className="space-y-4">
      <div className="card p-5 space-y-3">
        <input
          type="search"
          className="campo"
          placeholder={`🔍 Busca tu nombre entre los ${personas.length}…`}
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
        <ul className="max-h-80 space-y-1 overflow-y-auto">
          {visibles.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => setElegida(p.id)}
                className={`w-full rounded-xl border px-3 py-2.5 text-left transition ${
                  elegida === p.id ? "border-miel bg-miel/20" : "border-crema/10 hover:bg-crema/5"
                }`}
              >
                {elegida === p.id ? "✓ " : ""}
                {p.nombre}
              </button>
            </li>
          ))}
          {visibles.length === 0 && <li className="text-sm text-crema/50">Nadie se llama así.</li>}
        </ul>
        {error && <p className="text-coral text-sm">{error}</p>}
        <button
          type="button"
          disabled={!elegida || enviando}
          onClick={() => elegida && enviar(elegida)}
          className="boton w-full text-lg"
        >
          {enviando ? "Enviando…" : nombreElegido ? `Soy ${nombreElegido}` : "Elige tu nombre"}
        </button>
      </div>

      <div className="text-center space-y-2">
        <button
          type="button"
          disabled={enviando}
          onClick={() => enviar(null)}
          className="text-sm text-crema/60 underline hover:text-crema"
        >
          No estoy en la lista
        </button>
        <p>
          <button type="button" onClick={() => signOut({ callbackUrl: "/entrar" })} className="text-xs text-crema/40 underline">
            Me he equivocado de email: salir
          </button>
        </p>
      </div>
    </div>
  );
}
