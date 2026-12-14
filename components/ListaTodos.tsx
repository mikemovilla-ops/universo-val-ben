"use client";

import { useState } from "react";
import Avatar from "@/components/Avatar";
import EnlaceConCarga from "@/components/EnlaceConCarga";
import { normalizar } from "@/lib/recetas";

export type PersonaLista = {
  id: string;
  nombre: string; // como se le llama (apodo o nombre)
  completo: string | null; // nombre y apellidos, si difiere
  fotoUrl: string | null;
};

// "Todos, por orden alfabético" con un buscador que filtra al escribir, sin
// importar tildes ni mayúsculas, por nombre, apellidos o apodo.
export default function ListaTodos({ personas }: { personas: PersonaLista[] }) {
  const [busqueda, setBusqueda] = useState("");
  const palabras = normalizar(busqueda).split(/\s+/).filter(Boolean);
  const visibles = palabras.length
    ? personas.filter((p) => {
        const texto = normalizar(`${p.nombre} ${p.completo ?? ""}`);
        return palabras.every((w) => texto.includes(w));
      })
    : personas;

  return (
    <div className="space-y-3">
      <input
        type="search"
        className="campo"
        placeholder={`🔍 Buscar entre los ${personas.length}…`}
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
      />
      {visibles.length === 0 ? (
        <p className="text-crema/50 text-sm px-1">Nadie se llama así.</p>
      ) : (
        <ul className="grid gap-1 sm:grid-cols-2">
          {visibles.map((p) => (
            <li key={p.id}>
              <EnlaceConCarga href={`/familia/${p.id}`} className="flex items-center gap-3 rounded-xl p-2 hover:bg-crema/5">
                <Avatar nombre={p.nombre} fotoUrl={p.fotoUrl} size={40} />
                <span>
                  <span className="block">{p.nombre}</span>
                  {p.completo && <span className="block text-xs text-crema/50">{p.completo}</span>}
                </span>
              </EnlaceConCarga>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
