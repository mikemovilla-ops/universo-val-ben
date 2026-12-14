// Datos "de DNI" para el carnet de la ficha de cada persona
// (components/CarnetFamilia.tsx). Todo inventado y de broma, pero con la
// pinta del de verdad: número de documento y las dos líneas de abajo con
// <<< (la "zona de lectura mecánica").

const LARGO_LINEA = 30;

// Mayúsculas, sin tildes ni eñes, y todo lo que no sea letra o número → "<".
export function aMRZ(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "<");
}

function rellenar(s: string): string {
  return (s + "<".repeat(LARGO_LINEA)).slice(0, LARGO_LINEA);
}

// Nº de documento: VB + año de nacimiento (o 0000) + un trozo del id, para
// que sea siempre el mismo para cada persona.
export function numeroCarnet(id: string, nacimiento: Date | null): string {
  const anio = nacimiento ? String(nacimiento.getUTCFullYear()) : "0000";
  return `VB-${anio}-${id.slice(-5).toUpperCase()}`;
}

// Las dos líneas de abajo del carnet:
//   IDVALBEN<<APELLIDO<APELLIDO<<NOMBRE<<<
//   AAMMDD<P<ROL<<<<<<<<<<<<<<<<<<<<<<
export function lineasMRZ(p: {
  nombre: string;
  apellidos: string | null;
  fechaNacimiento: Date | null;
  rol: "PADRE" | "HIJO" | "FAMILIAR";
}): [string, string] {
  const apellidos = p.apellidos ? aMRZ(p.apellidos) : "";
  const linea1 = rellenar(`IDVALBEN<<${apellidos}${apellidos ? "<<" : ""}${aMRZ(p.nombre)}`);
  const f = p.fechaNacimiento;
  const aammdd = f
    ? `${String(f.getUTCFullYear()).slice(2)}${String(f.getUTCMonth() + 1).padStart(2, "0")}${String(f.getUTCDate()).padStart(2, "0")}`
    : "<<<<<<";
  const rol = { PADRE: "PROGENITOR", HIJO: "HIJO", FAMILIAR: "FAMILIA" }[p.rol];
  const linea2 = rellenar(`${aammdd}<ESP<${rol}`);
  return [linea1, linea2];
}
