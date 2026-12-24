// Resultado de aprobar a alguien desde el email de "X dice que es Y"
// (?acceso=... en la URL, ver app/api/aprobar-acceso).
export default function AvisoAcceso({ acceso }: { acceso?: string }) {
  if (!acceso) return null;
  const ok = acceso === "ok";
  const texto = ok
    ? "✅ Hecho: ya puede entrar con su email. Le hemos avisado por correo."
    : acceso === "ya"
      ? "Ese email ya estaba en su ficha: ya podía entrar."
      : acceso;
  return (
    <p className={`card p-4 ${ok ? "border-salvia/50 text-salvia" : "border-coral/40 text-crema/85"}`}>{texto}</p>
  );
}
