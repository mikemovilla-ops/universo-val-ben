"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { empezarCarga, hayCarga, suscribirCarga } from "@/lib/carga";

// Señal de "estoy cargando" para toda la app:
//  - una barra animada arriba del todo, en cuanto se toca algo;
//  - si tarda más de un instante, un aviso "Cargando…" con un circulito
//    girando abajo en el centro (encima de la barra de navegación en el
//    móvil), que es donde está el dedo y donde se ve.
// Se enciende con cualquier enlace interno que se toque (escuchando los
// clics de toda la página) y con las transiciones de useTransicionConCarga
// (botones que guardan y recargan datos).
export default function IndicadorCarga() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const cargando = useSyncExternalStore(suscribirCarga, hayCarga, () => false);
  const [visibleAviso, setVisibleAviso] = useState(false);

  // Clics en enlaces internos (los <Link> normales no avisan de nada).
  useEffect(() => {
    let terminar: (() => void) | null = null;
    let seguro: ReturnType<typeof setTimeout> | null = null;

    function alPulsar(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement | null)?.closest?.("a");
      if (!a || !a.href || a.target === "_blank" || a.hasAttribute("download")) return;
      const destino = new URL(a.href, window.location.href);
      if (destino.origin !== window.location.origin) return;
      // Solo cambia el #ancla: no hay nada que cargar.
      if (destino.pathname === window.location.pathname && destino.search === window.location.search) return;
      terminar?.();
      terminar = empezarCarga();
      if (seguro) clearTimeout(seguro);
      // Por si la navegación se cancela: nunca dejarlo encendido para siempre.
      seguro = setTimeout(() => terminar?.(), 20_000);
    }

    // Fase de captura: así se apunta antes de que el propio enlace haga
    // preventDefault (EnlaceConCarga, Navbar...), que ya se apuntan solos.
    document.addEventListener("click", alPulsar, true);
    (window as unknown as { __terminarCargaEnlace?: () => void }).__terminarCargaEnlace = () => {
      terminar?.();
      terminar = null;
      if (seguro) clearTimeout(seguro);
    };
    return () => {
      document.removeEventListener("click", alPulsar, true);
      terminar?.();
      if (seguro) clearTimeout(seguro);
    };
  }, []);

  // Al llegar a la página nueva, se apaga lo encendido por el clic.
  useEffect(() => {
    (window as unknown as { __terminarCargaEnlace?: () => void }).__terminarCargaEnlace?.();
  }, [pathname, searchParams]);

  // El aviso grande solo si tarda: para cargas instantáneas basta la barra.
  useEffect(() => {
    if (!cargando) {
      setVisibleAviso(false);
      return;
    }
    const t = setTimeout(() => setVisibleAviso(true), 350);
    return () => clearTimeout(t);
  }, [cargando]);

  return (
    <>
      <div
        aria-hidden
        className={`pointer-events-none fixed inset-x-0 top-0 z-[70] h-1 overflow-hidden transition-opacity duration-200 ${
          cargando ? "opacity-100" : "opacity-0"
        }`}
      >
        <div className="barra-carga h-full w-1/3 bg-mielbrillante shadow-[0_0_8px_#C9D56E]" />
      </div>
      <div
        role="status"
        aria-live="polite"
        className={`pointer-events-none fixed inset-x-0 bottom-24 md:bottom-6 z-[70] flex justify-center transition-all duration-200 ${
          visibleAviso ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2"
        }`}
      >
        {visibleAviso && (
          <span className="flex items-center gap-2 rounded-full border border-crema/15 bg-nogaldark/95 px-4 py-2 text-sm text-crema shadow-lg shadow-black/50">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-mielbrillante border-t-transparent" />
            Cargando…
          </span>
        )}
      </div>
    </>
  );
}
