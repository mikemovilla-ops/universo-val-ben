"use client";

import { useState } from "react";

// Cuadro para mandar una sugerencia al admin (por email), como en la Quiniela.
export default function FormularioSugerencia() {
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [ok, setOk] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setOk(false);
    if (!texto.trim()) {
      setError("Escribe algo antes de enviar.");
      return;
    }
    setEnviando(true);
    try {
      const res = await fetch("/api/sugerencias", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ texto }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "No se pudo enviar la sugerencia.");
      setOk(true);
      setTexto("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo enviar la sugerencia.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={enviar} className="space-y-3">
      <textarea
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value);
          setOk(false);
        }}
        maxLength={2000}
        rows={7}
        placeholder="¿Qué cambiarías, arreglarías o añadirías? Una idea, algo que no funciona, algo que no se entiende…"
        className="campo min-h-40"
      />
      <p className="text-right text-xs text-crema/35">{texto.length} / 2000</p>
      {error && <p className="text-coral text-sm">{error}</p>}
      {ok && <p className="text-salvia">✅ ¡Gracias! Se la hemos mandado al administrador.</p>}
      <button type="submit" disabled={enviando || texto.trim() === ""} className="boton w-full text-lg">
        {enviando ? "Enviando…" : "💡 Enviar sugerencia"}
      </button>
    </form>
  );
}
