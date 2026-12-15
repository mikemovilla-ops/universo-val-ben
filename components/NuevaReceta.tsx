"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Modal from "@/components/Modal";
import SelectorPersonas, { type OpcionPersona } from "@/components/SelectorPersonas";
import { useTransicionConCarga } from "@/lib/carga";

// Botones grandes arriba de Recetas: "Pedir una receta" (a tus hermanos o
// ancestros, que son los que pueden escribirla) y "Escribir una receta
// nueva" (una tuya, sin que nadie la haya pedido).
export default function NuevaReceta({
  puedePedir,
  puedeEscribir,
  posibles,
}: {
  puedePedir: boolean;
  puedeEscribir: boolean;
  posibles: OpcionPersona[]; // a quién se la puedes pedir
}) {
  const router = useRouter();
  const [modo, setModo] = useState<"pedir" | "escribir" | null>(null);
  const [titulo, setTitulo] = useState("");
  const [nota, setNota] = useState("");
  const [destinatarios, setDestinatarios] = useState<string[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hecho, setHecho] = useState(false);
  const [, startTransition] = useTransicionConCarga();

  function abrir(m: "pedir" | "escribir") {
    setModo(m);
    setTitulo("");
    setNota("");
    // Si solo hay una persona posible, ya viene marcada
    setDestinatarios(posibles.length === 1 ? [posibles[0].id] : []);
    setError(null);
    setHecho(false);
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (modo === "pedir" && destinatarios.length === 0) {
      setError("Toca a quién (o a quiénes) se la pides.");
      return;
    }
    setEnviando(true);
    setError(null);
    try {
      const res = await fetch("/api/recetas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accion: modo, titulo, nota, destinatarios }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "No se pudo guardar.");
      if (modo === "escribir") {
        startTransition(() => router.push(`/recetas/${data.id}/editar`));
      } else {
        setHecho(true);
        setEnviando(false);
        startTransition(() => router.refresh());
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar.");
      setEnviando(false);
    }
  }

  return (
    <>
      <div className="flex flex-col gap-2 sm:flex-row">
        {puedePedir && (
          <button onClick={() => abrir("pedir")} className="boton text-lg py-3">
            🙋 Pedir una receta
          </button>
        )}
        {puedeEscribir && (
          <button onClick={() => abrir("escribir")} className={puedePedir ? "boton-secundario py-3" : "boton text-lg py-3"}>
            ✍️ Escribir una receta nueva
          </button>
        )}
      </div>

      {modo && (
        <Modal titulo={modo === "pedir" ? "Pedir una receta" : "Escribir una receta nueva"} onClose={() => setModo(null)}>
          {hecho ? (
            <div className="space-y-4">
              <p className="text-lg">✅ ¡Pedida!</p>
              <p className="text-crema/70">
                {(() => {
                  const nombres = posibles.filter((p) => destinatarios.includes(p.id)).map((p) => p.nombre);
                  const lista =
                    nombres.length > 1 ? `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}` : nombres[0];
                  return `${lista} ${nombres.length > 1 ? "la verán" : "la verá"} en «Pedidas» (y les llegará un email). Te avisaremos cuando esté lista.`;
                })()}
              </p>
              <button onClick={() => setModo(null)} className="boton w-full">
                Vale
              </button>
            </div>
          ) : (
            <form onSubmit={enviar} className="space-y-4">
              <label className="block">
                <span className="etiqueta-campo">{modo === "pedir" ? "¿Qué receta quieres?" : "¿Qué receta vas a escribir?"}</span>
                <input
                  className="campo"
                  placeholder="Ej.: Croquetas de jamón"
                  value={titulo}
                  onChange={(e) => setTitulo(e.target.value)}
                  required
                  autoFocus
                />
              </label>
              {modo === "pedir" && (
                <div>
                  <span className="etiqueta-campo">¿A quién se la pides? Toca a uno o a varios</span>
                  {posibles.length === 0 ? (
                    <p className="text-sm text-crema/50">
                      No tienes a nadie en el árbol a quien pedírsela (solo se pueden pedir a padres, abuelos, tíos, hermanos y
                      bisabuelos). Si falta alguien, díselo al administrador.
                    </p>
                  ) : (
                    <>
                      <SelectorPersonas opciones={posibles} seleccion={destinatarios} onCambio={setDestinatarios} />
                      {destinatarios.length > 1 && (
                        <p className="mt-1 text-xs text-crema/50">La podrá escribir cualquiera de ellos.</p>
                      )}
                    </>
                  )}
                </div>
              )}
              {modo === "pedir" && (
                <label className="block">
                  <span className="etiqueta-campo">¿Algún detalle? (opcional)</span>
                  <textarea
                    className="campo min-h-20"
                    placeholder="Ej.: las que hacías los domingos, con mucha bechamel"
                    value={nota}
                    onChange={(e) => setNota(e.target.value)}
                  />
                </label>
              )}
              {error && <p className="text-coral">{error}</p>}
              <button
                type="submit"
                disabled={enviando || (modo === "pedir" && posibles.length === 0)}
                className="boton w-full text-lg"
              >
                {enviando ? "Un momento…" : modo === "pedir" ? "Pedir" : "Empezar a escribirla"}
              </button>
            </form>
          )}
        </Modal>
      )}
    </>
  );
}
