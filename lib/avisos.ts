import { prisma } from "@/lib/prisma";
import type { Viewer } from "@/lib/sesion";

// Recetas que le tocan a alguien (para el puntito de "Recetas" en el menú,
// como el de "Foro" en Tarados Malibú):
//  - pedidas: se las han pedido a él y nadie las ha empezado (o, las
//    antiguas pedidas sin destinatario, si es uno de los 5);
//  - escribiendo: las está escribiendo él y todavía no están terminadas.
export async function recetasPendientes(v: Viewer | null): Promise<{ pedidas: number; escribiendo: number }> {
  if (!v?.personaId) return { pedidas: 0, escribiendo: 0 };
  const [pedidas, escribiendo] = await Promise.all([
    prisma.receta.count({
      where: {
        estado: "PEDIDA",
        OR: [
          { destinatarios: { some: { id: v.personaId } } },
          ...(v.esNucleo ? [{ destinatarios: { none: {} } }] : []),
        ],
      },
    }),
    prisma.receta.count({ where: { estado: "EN_CURSO", redactorId: v.personaId } }),
  ]);
  return { pedidas, escribiendo };
}
