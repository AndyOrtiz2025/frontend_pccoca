import { afterEach, describe, expect, it, vi } from "vitest";
import { SignJWT } from "jose";
import { autenticarMock } from "./mock-users";
import { estaBloqueado, limpiarIntentos, registrarFallo } from "./rate-limit";
import { rolDeRuta } from "./roles";
import { loginSchema, MAX_PASSWORD, recuperarSchema } from "@/schemas/auth.schema";
import {
  DURACION_SESION_SEG,
  firmarSesion,
  leerSesion,
  opcionesCookieHasta,
  rolDeLaCookie,
} from "./session";

describe("sesión firmada", () => {
  it("lee lo que firma", async () => {
    const token = await firmarSesion({ usuario: "paola", nombre: "Paola", rol: "paola" });
    expect(await leerSesion(token)).toEqual({
      usuario: "paola",
      nombre: "Paola",
      rol: "paola",
      version: 1,
    });
  });

  it("rechaza un token alterado o vacío", async () => {
    const token = await firmarSesion({ usuario: "carlos", nombre: "Carlos", rol: "empleado" });
    const [h, , f] = token.split(".");
    const falso = Buffer.from(
      JSON.stringify({ sub: "carlos", nombre: "Carlos", rol: "paola" }),
    ).toString("base64url");
    expect(await leerSesion(`${h}.${falso}.${f}`)).toBeNull();
    expect(await leerSesion(undefined)).toBeNull();
    expect(await leerSesion("basura")).toBeNull();
  });
});

describe("rolDeRuta", () => {
  it("identifica el rol por el primer segmento", () => {
    expect(rolDeRuta("/paola/reportes")).toBe("paola");
    expect(rolDeRuta("/empleado")).toBe("empleado");
    expect(rolDeRuta("/login/oscar")).toBeNull();
    expect(rolDeRuta("/")).toBeNull();
  });
});

describe("autenticarMock", () => {
  it("exige que el usuario pertenezca al perfil elegido", () => {
    expect(autenticarMock("paola", "paola", "pccoca2026")?.rol).toBe("paola");
    expect(autenticarMock("empleado", "paola", "pccoca2026")).toBeNull();
    expect(autenticarMock("paola", "paola", "otra")).toBeNull();
  });
});

describe("validación del login", () => {
  it("pide usuario y contraseña", () => {
    expect(loginSchema.safeParse({ perfil: "oscar", usuario: " ", password: "" }).success).toBe(
      false,
    );
  });

  it("limita la contraseña a 72 caracteres (BCrypt)", () => {
    const larga = "a".repeat(MAX_PASSWORD + 1);
    expect(
      loginSchema.safeParse({ perfil: "oscar", usuario: "oscar", password: larga }).success,
    ).toBe(false);
  });

  it("valida el correo de recuperación", () => {
    expect(recuperarSchema.safeParse({ correo: "paola@pccoca.com" }).success).toBe(true);
    expect(recuperarSchema.safeParse({ correo: "paola" }).success).toBe(false);
  });
});

describe("límite de intentos", () => {
  it("bloquea después de 5 fallos y se limpia al entrar bien", () => {
    const claves = ["ip:prueba", "usuario:prueba"];
    for (let i = 0; i < 4; i++) registrarFallo(claves);
    expect(estaBloqueado(claves)).toBe(false);
    registrarFallo(claves);
    expect(estaBloqueado(claves)).toBe(true);
    limpiarIntentos(claves);
    expect(estaBloqueado(claves)).toBe(false);
  });

  it("se desbloquea después de 15 minutos", () => {
    const claves = ["ip:tiempo"];
    const t0 = 1_000_000;
    for (let i = 0; i < 5; i++) registrarFallo(claves, t0);
    expect(estaBloqueado(claves, t0)).toBe(true);
    expect(estaBloqueado(claves, t0 + 15 * 60 * 1000 + 1)).toBe(false);
  });
});

describe("rol de la cookie (revisión rápida del proxy)", () => {
  afterEach(() => vi.unstubAllEnvs());

  /** Token como el del backend: firmado con un secreto que Next.js no conoce. */
  const tokenDelBackend = (rol: string, venceEnSeg: number) =>
    new SignJWT({ rol, sid: "s-1" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("6f1c0d0e-0000-4000-8000-000000000001")
      .setExpirationTime(Math.floor(Date.now() / 1000) + venceEnSeg)
      .sign(new TextEncoder().encode("secreto-del-backend-que-next-no-conoce-123"));

  it("con datos de prueba revisa la firma de Next.js", async () => {
    vi.stubEnv("USE_MOCKS", undefined);
    const propio = await firmarSesion({ usuario: "carlos", nombre: "Carlos", rol: "empleado" });
    expect(await rolDeLaCookie(propio)).toBe("empleado");
    expect(await rolDeLaCookie(await tokenDelBackend("oscar", 600))).toBeNull();
    expect(await rolDeLaCookie(undefined)).toBeNull();
  });

  it("con el backend solo lee el rol y el vencimiento (la firma la revisa el backend)", async () => {
    vi.stubEnv("USE_MOCKS", "false");
    expect(await rolDeLaCookie(await tokenDelBackend("oscar", 600))).toBe("oscar");
    expect(await rolDeLaCookie(await tokenDelBackend("oscar", -10))).toBeNull();
    expect(await rolDeLaCookie(await tokenDelBackend("jefe", 600))).toBeNull();
    expect(await rolDeLaCookie("esto-no-es-un-token")).toBeNull();
  });

  it("la cookie del backend vence cuando vence su sesión (nunca más de 8 horas)", () => {
    const enUnaHora = new Date(Date.now() + 3600_000).toISOString();
    expect(opcionesCookieHasta(enUnaHora).maxAge).toBeGreaterThanOrEqual(3598);
    expect(opcionesCookieHasta(enUnaHora).maxAge).toBeLessThanOrEqual(3600);
    expect(opcionesCookieHasta(enUnaHora).httpOnly).toBe(true);
    const enUnDia = new Date(Date.now() + 86_400_000).toISOString();
    expect(opcionesCookieHasta(enUnDia).maxAge).toBe(DURACION_SESION_SEG);
    expect(opcionesCookieHasta("2020-01-01T00:00:00Z").maxAge).toBe(0);
  });
});

describe("IP para el límite de intentos", () => {
  it("toma la última de X-Forwarded-For: las primeras se pueden inventar", async () => {
    const { ipDeLaCabecera } = await import("./ip");
    expect(ipDeLaCabecera("1.1.1.1, 200.1.2.3")).toBe("200.1.2.3");
    expect(ipDeLaCabecera("200.1.2.3")).toBe("200.1.2.3");
    expect(ipDeLaCabecera("2001:db8::1")).toBe("2001:db8::1");
    expect(ipDeLaCabecera("1.1.1.1, <script>")).toBeNull();
    expect(ipDeLaCabecera(null)).toBeNull();
  });
});
