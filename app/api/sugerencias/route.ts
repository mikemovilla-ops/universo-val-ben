import { NextResponse } from "next/server";
import { viewerApi } from "@/lib/sesion";
import { enviarSugerencia, minutosParaOtraSugerencia, olvidarSugerencia } from "@/lib/email";

// Buzón de sugerencias, como en la Quiniela: cualquiera que haya entrado
// puede mandar una. No se guarda en la base de datos: va por email a los
// admins. Como mucho una cada 30 minutos por persona.
export async function POST(req: Request) {
  const v = await viewerApi();
  if (v instanceof NextResponse) return v;

  const body = (await req.json().catch(() => ({}))) as { texto?: unknown };
  const texto = typeof body.texto === "string" ? body.texto.trim() : "";
  if (!texto) return NextResponse.json({ error: "Escribe algo antes de enviar." }, { status: 400 });
  if (texto.length > 2000) return NextResponse.json({ error: "El mensaje es demasiado largo." }, { status: 400 });

  const clave = v.userId;
  const espera = minutosParaOtraSugerencia(clave, Date.now());
  if (espera > 0) {
    return NextResponse.json(
      { error: `Ya has mandado una sugerencia hace poco. Espera ${espera} min antes de mandar otra.` },
      { status: 429 }
    );
  }

  try {
    await enviarSugerencia({ nombre: v.nombre || v.email || "Alguien", email: v.email }, texto);
  } catch (e) {
    // No ha salido: que pueda volver a intentarlo sin esperar.
    olvidarSugerencia(clave);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "No se pudo enviar la sugerencia." },
      { status: 500 }
    );
  }
  return NextResponse.json({ ok: true });
}
