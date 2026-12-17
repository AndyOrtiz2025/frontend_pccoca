import { usarMocks } from "@/lib/datos/modo";
import { decodeJwt, jwtVerify, SignJWT } from "jose";
import { esRol, type Rol } from "./roles";

/** Nombre de la cookie de sesión (HttpOnly: el JavaScript del navegador no la puede leer). */
export const COOKIE_SESION = "pccoca_session";

/** La sesión se cierra sola después de 8 horas (un turno). */
export const DURACION_SESION_SEG = 60 * 60 * 8;

export interface Sesion {
  usuario: string;
  nombre: string;
  rol: Rol;
  /** Versión de la cuenta al entrar: si después cambian la contraseña o lo desactivan, ya no vale. */
  version?: number;
  /** Foto de perfil al día (Paola y Oscar). No va en la cookie: se lee en cada página. */
  fotoUrl?: string;
}

function clave() {
  const secreto = process.env.SESSION_SECRET;
  if (!secreto || secreto.length < 32) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("SESSION_SECRET debe tener al menos 32 caracteres");
    }
    // Solo en desarrollo, para que el proyecto arranque sin configurar nada.
    return new TextEncoder().encode("solo-desarrollo-no-usar-en-produccion-pccoca");
  }
  return new TextEncoder().encode(secreto);
}

export async function firmarSesion(sesion: Sesion): Promise<string> {
  return new SignJWT({ nombre: sesion.nombre, rol: sesion.rol, v: sesion.version ?? 1 })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(sesion.usuario)
    .setIssuedAt()
    .setExpirationTime(`${DURACION_SESION_SEG}s`)
    .sign(clave());
}

/** Devuelve la sesión si el token es válido y no ha vencido; si no, null. */
export async function leerSesion(token: string | undefined): Promise<Sesion | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, clave(), { algorithms: ["HS256"] });
    if (!payload.sub || typeof payload.nombre !== "string" || !esRol(payload.rol)) return null;
    const version = typeof payload.v === "number" ? payload.v : 1;
    return { usuario: payload.sub, nombre: payload.nombre, rol: payload.rol, version };
  } catch {
    return null;
  }
}

/**
 * Solo el rol de la cookie, para que el proxy redirija rápido ("optimistic check").
 *
 * - Con datos de prueba: la firma la pone y la revisa Next.js (SESSION_SECRET).
 * - Con el backend (USE_MOCKS=false): el token lo firma el backend con un secreto que Next.js no
 *   conoce, así que aquí solo se LEE (rol y vencimiento) sin verificar la firma. No es la
 *   seguridad: el backend revisa la firma y la sesión en cada petición, y cada página pregunta
 *   la sesión al backend (`obtenerSesion`).
 *
 * Usa `usarMocks()` de datos/modo.ts (sin "server-only", el proxy lo admite).
 */
export async function rolDeLaCookie(
  token: string | undefined,
  ahora = Date.now(),
): Promise<Rol | null> {
  if (!token) return null;
  if (usarMocks()) return (await leerSesion(token))?.rol ?? null;
  try {
    const { exp, rol } = decodeJwt(token);
    if (typeof exp !== "number" || exp * 1000 <= ahora) return null;
    return esRol(rol) ? rol : null;
  } catch {
    return null;
  }
}

/** Opciones de la cookie con el token del backend: vence cuando vence la sesión (8 horas). */
export function opcionesCookieHasta(vence: string) {
  const segundos = Math.floor((new Date(vence).getTime() - Date.now()) / 1000);
  return { ...opcionesCookie, maxAge: Math.max(0, Math.min(segundos, DURACION_SESION_SEG)) };
}

export const opcionesCookie = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: DURACION_SESION_SEG,
};
