import { formatFechaLarga, edad, aYMD } from "@/lib/fechas";
import { iniciales } from "@/lib/familia";
import { lineasMRZ, numeroCarnet } from "@/lib/carnet";

// Cabecera de la ficha de cada persona, con forma de carnet de identidad
// de la familia: foto rectangular a la izquierda, campos con etiqueta
// pequeña a la derecha, número de documento, sello "LOS 5" y las dos
// líneas de <<< de abajo. Proporción de tarjeta (85,6 × 54 mm) en pantallas
// anchas; en el móvil crece en alto lo que haga falta para que se lea bien.
export default function CarnetFamilia({
  persona,
  nombreVisible,
  hoy,
  cumpleHoy,
  parentesco,
}: {
  // Qué es esta persona para quien está mirando la ficha ("Abuelo /
  // Abuela", "Eres tú"...); null si no tiene un parentesco con nombre.
  parentesco: string | null;
  persona: {
    id: string;
    nombre: string;
    apellidos: string | null;
    apodo: string | null;
    fotoUrl: string | null;
    fechaNacimiento: Date | null;
    fechaFallecimiento: Date | null;
    lugarNacimiento: string | null;
    rol: "PADRE" | "HIJO" | "FAMILIAR";
    esNucleo: boolean;
    createdAt: Date;
  };
  nombreVisible: string;
  hoy: string;
  cumpleHoy: number | null; // años que cumple hoy, o null
}) {
  const vivo = !persona.fechaFallecimiento;
  const anos = persona.fechaNacimiento
    ? edad(persona.fechaNacimiento, persona.fechaFallecimiento ? aYMD(persona.fechaFallecimiento) : hoy)
    : null;
  const [mrz1, mrz2] = lineasMRZ(persona);

  const Campo = ({ etiqueta, children, ancho }: { etiqueta: string; children: React.ReactNode; ancho?: boolean }) => (
    <div className={ancho ? "col-span-2" : ""}>
      <dt className="text-[9px] font-semibold uppercase tracking-[0.12em] text-burdeos/70">{etiqueta}</dt>
      <dd className="text-[15px] font-semibold leading-tight text-nogaldark break-words">{children}</dd>
    </div>
  );

  return (
    <section
      aria-label={`Carnet de ${nombreVisible}`}
      className="relative mx-auto w-full max-w-xl rounded-2xl text-nogaldark shadow-xl shadow-black/50 ring-1 ring-black/20 sm:aspect-[1.586]"
      style={{
        background:
          "radial-gradient(circle at 85% 20%, rgba(169,184,78,0.35), transparent 45%), radial-gradient(circle at 10% 90%, rgba(127,10,30,0.18), transparent 50%), linear-gradient(135deg, #FBEFD9 0%, #F3E2C4 55%, #EAD3AE 100%)",
      }}
    >
      {/* Marca de agua: el logo, muy suave (recortado a la tarjeta; el
          resto del carnet no se recorta, para que un apellido largo nunca
          quede cortado: la tarjeta crece en alto si hace falta) */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo.png"
          alt=""
          className="absolute -right-10 top-1/2 h-64 w-64 -translate-y-1/2 opacity-[0.09]"
          // Difuminado en los bordes: que no se note el cuadrado del logo
          style={{
            maskImage: "radial-gradient(circle, black 35%, transparent 68%)",
            WebkitMaskImage: "radial-gradient(circle, black 35%, transparent 68%)",
          }}
        />
      </div>

      <div className="relative flex h-full flex-col">
        {/* Banda de arriba */}
        <header className="flex items-center gap-2 rounded-t-2xl bg-burdeos px-4 py-2 text-crema">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" className="h-7 w-7 rounded-md" />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="font-display text-[13px] font-semibold tracking-wide">UNIVERSO VAL-BEN</p>
            <p className="text-[9px] uppercase tracking-[0.18em] text-crema/70">Documento Nacional de Familia</p>
          </div>
          <p className="shrink-0 font-mono text-[11px] text-crema/90">{numeroCarnet(persona.id, persona.fechaNacimiento)}</p>
        </header>

        {/* Cuerpo: foto + campos */}
        <div className="flex flex-1 gap-4 px-4 pb-3 pt-3">
          <div className="flex shrink-0 flex-col items-center gap-1.5">
            <div
              className={`relative h-[136px] w-[104px] overflow-hidden rounded-lg bg-burdeos/10 ring-2 ${
                persona.esNucleo ? "ring-miel" : "ring-burdeos/25"
              }`}
            >
              {persona.fotoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={persona.fotoUrl}
                  alt={nombreVisible}
                  className={`h-full w-full object-cover ${vivo ? "" : "grayscale"}`}
                />
              ) : (
                <span className="flex h-full w-full items-center justify-center font-display text-4xl text-burdeos/60">
                  {iniciales(nombreVisible)}
                </span>
              )}
              {cumpleHoy !== null && (
                <span className="absolute -right-0.5 -top-0.5 rounded-bl-lg bg-miel px-1.5 py-0.5 text-lg leading-none">🎂</span>
              )}
            </div>
            {/* "Firma": el nombre por el que se le conoce, a mano */}
            <p className="max-w-[104px] truncate font-display text-[15px] italic text-burdeos/80" title="Firma">
              {nombreVisible}
            </p>
            {persona.esNucleo && (
              <span className="mt-0.5 rotate-[-8deg] rounded-md border-2 border-burdeos/60 px-2 py-0.5 font-display text-xs font-bold tracking-widest text-burdeos/70">
                LOS 5
              </span>
            )}
          </div>

          <dl className="grid min-w-0 flex-1 grid-cols-2 content-start gap-x-3 gap-y-2">
            <Campo etiqueta="Apellidos" ancho>
              {persona.apellidos || "—"}
            </Campo>
            <Campo etiqueta="Nombre" ancho>
              {persona.nombre}
            </Campo>
            {persona.apodo && (
              <Campo etiqueta="Conocido/a como" ancho>
                «{persona.apodo}»
              </Campo>
            )}
            <Campo etiqueta="Nacimiento">
              {persona.fechaNacimiento ? formatFechaLarga(persona.fechaNacimiento).replace(/ de (\d{4})$/, " $1") : "—"}
            </Campo>
            <Campo etiqueta={vivo ? "Edad" : "Fallecimiento"}>
              {vivo
                ? anos !== null
                  ? `${anos} años`
                  : "—"
                : persona.fechaFallecimiento
                  ? `✝ ${formatFechaLarga(persona.fechaFallecimiento).replace(/ de (\d{4})$/, " $1")}`
                  : "—"}
            </Campo>
            <Campo etiqueta="Lugar de nacimiento">{persona.lugarNacimiento || "—"}</Campo>
            <Campo etiqueta="Parentesco contigo">{parentesco ?? "Familia"}</Campo>
          </dl>
        </div>

        {cumpleHoy !== null && (
          <p className="mx-4 mb-2 rounded-lg bg-miel/30 px-3 py-1.5 text-center text-sm font-semibold text-nogaldark">
            🎉 ¡Hoy cumple {cumpleHoy} años!
          </p>
        )}

        {/* Zona de lectura mecánica */}
        <footer className="rounded-b-2xl border-t border-burdeos/15 bg-white/30 px-4 py-2 font-mono text-[11px] leading-snug tracking-[0.14em] text-nogaldark/70 sm:text-[12px]">
          <p className="truncate">{mrz1}</p>
          <p className="truncate">{mrz2}</p>
        </footer>
      </div>
    </section>
  );
}
