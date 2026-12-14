import { describe, expect, it } from "vitest";
import { debeAvisarDenegado, destinatariosFinales, escapeHtml } from "@/lib/email";

describe("debeAvisarDenegado", () => {
  it("avisa la primera vez y no vuelve a avisar del mismo email hasta pasadas 6 horas", () => {
    const registro = new Map<string, number>();
    const t0 = 1_000_000;
    expect(debeAvisarDenegado("x@gmail.com", t0, registro)).toBe(true);
    expect(debeAvisarDenegado("x@gmail.com", t0 + 60_000, registro)).toBe(false);
    expect(debeAvisarDenegado("x@gmail.com", t0 + 5 * 3_600_000, registro)).toBe(false);
    expect(debeAvisarDenegado("x@gmail.com", t0 + 6 * 3_600_000, registro)).toBe(true);
  });

  it("cada email lleva su propia cuenta", () => {
    const registro = new Map<string, number>();
    expect(debeAvisarDenegado("a@gmail.com", 0, registro)).toBe(true);
    expect(debeAvisarDenegado("b@gmail.com", 1, registro)).toBe(true);
  });
});

describe("destinatariosFinales", () => {
  it("en producción: familia + admins, sin repetir y en minúsculas", () => {
    expect(destinatariosFinales(["Papa@gmail.com", "yo@gmail.com"], ["yo@gmail.com"], true)).toEqual([
      "papa@gmail.com",
      "yo@gmail.com",
    ]);
  });
  it("fuera de producción: solo admins", () => {
    expect(destinatariosFinales(["papa@gmail.com"], ["yo@gmail.com"], false)).toEqual(["yo@gmail.com"]);
  });
});

describe("escapeHtml", () => {
  it("no deja colar etiquetas en el correo", () => {
    expect(escapeHtml('<a href="x">Hola</a>')).toBe("&lt;a href=&quot;x&quot;&gt;Hola&lt;/a&gt;");
  });
});
