import { describe, expect, it } from "vitest";
import { comprobarSolicitud, crearSolicitud, emailOcupado } from "@/lib/acceso";

const SECRETO = "secreto-de-prueba";

describe("solicitudes de acceso firmadas", () => {
  const t0 = 1_000_000_000_000;
  const s = crearSolicitud("David@Hotmail.com", "persona-david", t0, SECRETO);

  it("una solicitud recién creada es válida", () => {
    expect(comprobarSolicitud(s, t0 + 1000, SECRETO)).toEqual({ ok: true, email: "david@hotmail.com", personaId: "persona-david" });
  });
  it("caduca a los 7 días", () => {
    expect(comprobarSolicitud(s, t0 + 8 * 24 * 3600 * 1000, SECRETO)).toMatchObject({ ok: false });
  });
  it("no vale si se cambia el email, la persona o la caducidad", () => {
    expect(comprobarSolicitud({ ...s, email: "otro@hotmail.com" }, t0, SECRETO)).toMatchObject({ ok: false });
    expect(comprobarSolicitud({ ...s, persona: "persona-papa" }, t0, SECRETO)).toMatchObject({ ok: false });
    expect(comprobarSolicitud({ ...s, caduca: s.caduca + 999_999 }, t0, SECRETO)).toMatchObject({ ok: false });
  });
  it("no vale firmada con otra clave, ni incompleta", () => {
    expect(comprobarSolicitud(s, t0, "otra-clave")).toMatchObject({ ok: false });
    expect(comprobarSolicitud({ email: s.email, persona: s.persona }, t0, SECRETO)).toMatchObject({ ok: false });
  });
});

describe("emailOcupado", () => {
  const personas = [
    { id: "papa", email: "papa@gmail.com", emailAvisos: "papa@hotmail.com" },
    { id: "david", email: "david@gmail.com", emailAvisos: null },
  ];
  it("un email que ya usa otra persona (para entrar o de avisos) está ocupado", () => {
    expect(emailOcupado("PAPA@hotmail.com", "david", personas)).toBe(true);
    expect(emailOcupado("papa@gmail.com", null, personas)).toBe(true);
  });
  it("el suyo propio o uno nuevo, no", () => {
    expect(emailOcupado("papa@hotmail.com", "papa", personas)).toBe(false);
    expect(emailOcupado("david@hotmail.com", "david", personas)).toBe(false);
  });
});
