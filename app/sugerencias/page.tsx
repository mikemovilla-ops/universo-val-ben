import Link from "next/link";
import { requireViewer } from "@/lib/sesion";
import FormularioSugerencia from "@/components/FormularioSugerencia";

export const dynamic = "force-dynamic";

// Buzón de sugerencias (como en la Quiniela): lo que se escribe le llega por
// email al administrador; no se guarda ni lo ve nadie más.
export default async function Sugerencias() {
  await requireViewer();
  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-5">
      <h1 className="font-display text-3xl">💡 Sugerencias</h1>
      <p className="text-crema/70">
        ¿Se te ocurre algo para mejorar la app? ¿Algo no funciona o no se entiende? Cuéntaselo al administrador: le llega
        por email y no lo ve nadie más.
      </p>
      <div className="card p-5">
        <FormularioSugerencia />
      </div>
      <p className="text-center">
        <Link href="/" className="text-crema/50 text-sm underline hover:text-crema">
          Volver al inicio
        </Link>
      </p>
    </div>
  );
}
