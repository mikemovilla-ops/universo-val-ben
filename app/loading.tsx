// Lo que se ve en el contenido mientras llega una página nueva (en vez de
// quedarse la anterior "congelada" sin saber si el toque ha funcionado).
export default function Cargando() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-24 text-crema/60" role="status">
      <span className="h-10 w-10 animate-spin rounded-full border-4 border-mielbrillante border-t-transparent" />
      <span>Cargando…</span>
    </div>
  );
}
