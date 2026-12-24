"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import SubirImagen from "@/components/SubirImagen";
import { useTransicionConCarga } from "@/lib/carga";

export type ValoresPersona = {
  nombre: string;
  apellidos: string;
  apodo: string;
  email: string;
  telefono: string;
  fechaNacimiento: string; // YYYY-MM-DD
  fechaFallecimiento: string;
  lugarNacimiento: string;
  fotoUrl: string | null;
  sobreMi: string;
  esNucleo: boolean;
  avisosEmail: boolean;
  emailAvisos: string;
  progenitor1Id: string;
  progenitor2Id: string;
  parejaId: string;
  casados: boolean;
};

export const VALORES_VACIOS: ValoresPersona = {
  nombre: "",
  apellidos: "",
  apodo: "",
  email: "",
  telefono: "",
  fechaNacimiento: "",
  fechaFallecimiento: "",
  lugarNacimiento: "",
  fotoUrl: null,
  sobreMi: "",
  esNucleo: false,
  avisosEmail: true,
  emailAvisos: "",
  progenitor1Id: "",
  progenitor2Id: "",
  parejaId: "",
  casados: false,
};

// Formulario de una persona: dar de alta ("nueva") o editar ("editar"). Lo
// que se ve depende del nivel de quien lo usa (ver nivelEdicion en
// lib/permisos.ts):
//  - "admin": todo, también su lugar en el árbol y "uno de los 5".
//  - "familiar" (su pareja, sus hijos, sus padres/abuelos sin cuenta): datos
//    básicos, contacto, foto, email para entrar.
//  - "propio": la suya: contacto, foto, mote, "sobre mí", avisos.
// `relacion`: al dar de alta desde un atajo ("Añadir hijo/a", "Añadir
// padre/madre"...), qué será la persona nueva (texto que se enseña) y los
// datos de esa relación que se mandan.
export default function FormPersona({
  modo,
  nivel,
  id,
  inicial,
  otras,
  relacion,
  tienePareja = false,
  puedeEmails = true,
}: {
  modo: "nueva" | "editar";
  nivel: "admin" | "familiar" | "propio";
  id?: string;
  inicial: ValoresPersona;
  otras: { id: string; nombre: string }[];
  relacion?: { texto: string; datos: Record<string, string | null> };
  tienePareja?: boolean;
  // false: no enseñar sus emails ni sus avisos (es de alguien que ya puede
  // entrar y no eres tú ni el admin)
  puedeEmails?: boolean;
}) {
  const router = useRouter();
  const [v, setV] = useState(inicial);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [, startTransition] = useTransicionConCarga();
  const basicos = nivel !== "propio"; // nombre, apellidos, email, fallecimiento
  const admin = nivel === "admin"; // lugar en el árbol
  const quedarse = modo === "editar" && nivel === "propio"; // "Mis datos": no salir al guardar

  function set<K extends keyof ValoresPersona>(k: K, valor: ValoresPersona[K]) {
    setV((prev) => ({ ...prev, [k]: valor }));
    setOk(false);
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setGuardando(true);
    const comunes = {
      apodo: v.apodo,
      telefono: v.telefono,
      fechaNacimiento: v.fechaNacimiento,
      lugarNacimiento: v.lugarNacimiento,
      fotoUrl: v.fotoUrl,
      sobreMi: v.sobreMi,
      avisosEmail: v.avisosEmail,
      emailAvisos: v.emailAvisos,
    };
    const body = {
      ...comunes,
      ...(basicos
        ? { nombre: v.nombre, apellidos: v.apellidos, email: v.email, fechaFallecimiento: v.fechaFallecimiento }
        : {}),
      ...(admin
        ? {
            esNucleo: v.esNucleo,
            progenitor1Id: v.progenitor1Id,
            progenitor2Id: v.progenitor2Id,
            parejaId: v.parejaId,
            casados: !!v.parejaId && v.casados,
          }
        : {}),
      // Sin ser admin, "casados" solo al editar a alguien que ya tiene pareja
      ...(!admin && modo === "editar" && tienePareja ? { casados: v.casados } : {}),
      ...(modo === "nueva" && relacion ? relacion.datos : {}),
    };
    try {
      const res = await fetch(modo === "nueva" ? "/api/personas" : `/api/personas/${id}`, {
        method: modo === "nueva" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "No se pudo guardar.");
      const destino = `/familia/${modo === "nueva" ? data.id : id}`;
      if (quedarse) {
        setOk(true);
        setGuardando(false);
        startTransition(() => router.refresh());
      } else {
        startTransition(() => {
          router.push(destino);
          router.refresh();
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar.");
      setGuardando(false);
    }
  }

  const selectPersona = (campo: "progenitor1Id" | "progenitor2Id" | "parejaId", etiqueta: string) => (
    <label className="block">
      <span className="etiqueta-campo">{etiqueta}</span>
      <select className="campo" value={v[campo]} onChange={(e) => set(campo, e.target.value)}>
        <option value="">— Nadie / no está en el árbol —</option>
        {otras.map((o) => (
          <option key={o.id} value={o.id}>
            {o.nombre}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <form onSubmit={guardar} className="space-y-6">
      {modo === "nueva" && relacion && (
        <p className="card border-miel/40 p-4 text-crema/85">{relacion.texto}</p>
      )}

      <section className="card p-5 space-y-4">
        <h2 className="font-display text-lg">Foto</h2>
        <SubirImagen
          carpeta="personas"
          url={v.fotoUrl}
          onCambio={(u) => set("fotoUrl", u)}
          texto="📷 Poner foto"
          redonda
        />
      </section>

      <section className="card p-5 space-y-4">
        <h2 className="font-display text-lg">Datos</h2>
        {basicos && (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="etiqueta-campo">Nombre *</span>
              <input className="campo" required value={v.nombre} onChange={(e) => set("nombre", e.target.value)} />
            </label>
            <label className="block">
              <span className="etiqueta-campo">Apellidos</span>
              <input className="campo" value={v.apellidos} onChange={(e) => set("apellidos", e.target.value)} />
            </label>
          </div>
        )}
        <label className="block">
          <span className="etiqueta-campo">Cómo le llamamos (opcional)</span>
          <input
            className="campo"
            placeholder="Ej.: Mamá, Abuelo Paco, Chiqui…"
            value={v.apodo}
            onChange={(e) => set("apodo", e.target.value)}
          />
          <span className="text-xs text-crema/40">Si lo rellenas, es el nombre que se ve en toda la app.</span>
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="etiqueta-campo">Fecha de nacimiento</span>
            <input
              type="date"
              className="campo"
              value={v.fechaNacimiento}
              onChange={(e) => set("fechaNacimiento", e.target.value)}
            />
          </label>
          <label className="block">
            <span className="etiqueta-campo">Lugar de nacimiento</span>
            <input className="campo" value={v.lugarNacimiento} onChange={(e) => set("lugarNacimiento", e.target.value)} />
          </label>
        </div>
        <label className="block">
          <span className="etiqueta-campo">Teléfono</span>
          <input
            type="tel"
            className="campo"
            placeholder="600 123 456"
            value={v.telefono}
            onChange={(e) => set("telefono", e.target.value)}
          />
        </label>
        <label className="block">
          <span className="etiqueta-campo">Sobre mí</span>
          <textarea
            className="campo min-h-24"
            placeholder="Aficiones, a qué se dedica, lo que quieras contar…"
            value={v.sobreMi}
            onChange={(e) => set("sobreMi", e.target.value)}
          />
        </label>
        {basicos && (
          <label className="block">
            <span className="etiqueta-campo">Fecha de fallecimiento (si es el caso)</span>
            <input
              type="date"
              className="campo"
              value={v.fechaFallecimiento}
              onChange={(e) => set("fechaFallecimiento", e.target.value)}
            />
          </label>
        )}
      </section>

      {admin && (
        <section className="card p-5 space-y-4">
          <h2 className="font-display text-lg">Lugar en el árbol</h2>
          <p className="text-sm text-crema/60">
            Basta con decir sus padres y su pareja: hermanos, tíos, sobrinos, cuñados… se calculan solos.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            {selectPersona("progenitor1Id", "Padre o madre")}
            {selectPersona("progenitor2Id", "El otro padre o madre")}
          </div>
          {selectPersona("parejaId", "Pareja")}
          {v.parejaId && (
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                className="mt-1 h-5 w-5 accent-miel"
                checked={v.casados}
                onChange={(e) => set("casados", e.target.checked)}
              />
              <span>
                💍 Están casados
                <span className="block text-xs text-crema/50">
                  En el árbol salen unos anillos en vez del ♥. Se guarda para los dos.
                </span>
              </span>
            </label>
          )}
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              className="mt-1 h-5 w-5 accent-miel"
              checked={v.esNucleo}
              onChange={(e) => set("esNucleo", e.target.checked)}
            />
            <span>
              Es uno de los 5 (padres e hijos)
              <span className="block text-xs text-crema/50">Sale destacado en el árbol.</span>
            </span>
          </label>
        </section>
      )}

      {/* Sin ser admin, "casados" con su pareja (se guarda para los dos) */}
      {!admin && modo === "editar" && tienePareja && (
        <section className="card p-5">
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              className="mt-1 h-5 w-5 accent-miel"
              checked={v.casados}
              onChange={(e) => set("casados", e.target.checked)}
            />
            <span>
              💍 Casado/a con su pareja
              <span className="block text-xs text-crema/50">En el árbol salen unos anillos en vez del ♥.</span>
            </span>
          </label>
        </section>
      )}

      {basicos && puedeEmails && (
        <section className="card p-5 space-y-4">
          <h2 className="font-display text-lg">Acceso a la app</h2>
          <label className="block">
            <span className="etiqueta-campo">Email para entrar</span>
            <input
              type="email"
              className="campo"
              placeholder="nombre@gmail.com"
              value={v.email}
              onChange={(e) => set("email", e.target.value)}
            />
            <span className="text-xs text-crema/40">
              Podrá entrar con su cuenta de Google o con un enlace que le llega a este email (vale Hotmail, Yahoo…). Déjalo
              vacío si no va a entrar (abuelos, niños…).
            </span>
          </label>
        </section>
      )}

      {modo === "editar" && puedeEmails && (
        <section className="card p-5 space-y-4">
          <h2 className="font-display text-lg">Avisos por email</h2>
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              className="mt-1 h-5 w-5 accent-miel"
              checked={v.avisosEmail}
              onChange={(e) => set("avisosEmail", e.target.checked)}
            />
            <span>
              Recibir avisos de recetas
              <span className="block text-xs text-crema/50">
                Cuando alguien te pide una receta, y cuando está lista una que has pedido.
              </span>
            </span>
          </label>
          <label className="block">
            <span className="etiqueta-campo">Otro email (opcional)</span>
            <input
              type="email"
              className="campo"
              placeholder="p. ej. el de Hotmail"
              value={v.emailAvisos}
              onChange={(e) => set("emailAvisos", e.target.value)}
            />
            <span className="text-xs text-crema/40">
              Los avisos llegan aquí en vez de al principal, y también se puede entrar con él (con el enlace por email).
            </span>
          </label>
        </section>
      )}

      {/* Barra de guardar pegada abajo: siempre a mano, sin tener que bajar
          hasta el final del formulario (en el móvil, encima de la barra de
          navegación). */}
      <div className="sticky bottom-24 md:bottom-4 z-30">
        <div className="card bg-nogaldark/95 p-3 space-y-2 shadow-lg shadow-black/50">
          {error && <p className="text-coral text-sm">{error}</p>}
          {ok && <p className="text-salvia text-sm">✅ Guardado.</p>}
          <div className="flex gap-2">
            <button type="submit" disabled={guardando} className="boton flex-1 text-lg">
              {guardando ? "Guardando…" : modo === "nueva" ? "Añadir a la familia" : "💾 Guardar"}
            </button>
            {!quedarse && (
              <button type="button" onClick={() => router.back()} className="boton-secundario">
                Cancelar
              </button>
            )}
          </div>
        </div>
      </div>
    </form>
  );
}
