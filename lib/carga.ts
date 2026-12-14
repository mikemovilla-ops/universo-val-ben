"use client";

import { useEffect, useTransition } from "react";

// Estado global de "algo está cargando", para que el IndicadorCarga (barra
// arriba + aviso "Cargando…") se vea siempre que la app está esperando al
// servidor, toque donde toque el usuario. Cualquier parte de la app puede
// apuntarse con empezarCarga() y avisar al terminar con la función que
// devuelve.
let activas = 0;
const oyentes = new Set<() => void>();

function avisar() {
  oyentes.forEach((f) => f());
}

export function empezarCarga(): () => void {
  activas++;
  avisar();
  let terminada = false;
  return () => {
    if (terminada) return;
    terminada = true;
    activas = Math.max(0, activas - 1);
    avisar();
  };
}

export function hayCarga(): boolean {
  return activas > 0;
}

export function suscribirCarga(f: () => void): () => void {
  oyentes.add(f);
  return () => {
    oyentes.delete(f);
  };
}

// Igual que useTransition de React, pero mientras la transición está
// pendiente (navegar a otra página, refrescar datos tras guardar...) se
// enciende el indicador global de carga. Usar siempre este en vez de
// useTransition para router.push / router.refresh.
export function useTransicionConCarga() {
  const [pendiente, startTransition] = useTransition();
  useEffect(() => {
    if (!pendiente) return;
    return empezarCarga();
  }, [pendiente]);
  return [pendiente, startTransition] as const;
}
