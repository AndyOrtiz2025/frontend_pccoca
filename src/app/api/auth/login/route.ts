import { ipDeLaCabecera } from "@/lib/auth/ip";
import { NextResponse, type NextRequest } from "next/server";
import { autenticarMock } from "@/lib/auth/mock-users";
import { estaBloqueado, limpiarIntentos, registrarFallo } from "@/lib/auth/rate-limit";
import { respuestaDeError } from "@/lib/auth/respuestas";
import { INICIO_ROL } from "@/lib/auth/roles";
import { loginSchema, type LoginInput } from "@/schemas/auth.schema";
import {
  COOKIE_SESION,
  firmarSesion,
  opcionesCookie,
  opcionesCookieHasta,
} from "@/lib/auth/session";
import { ErrorBackend, llamarBackend } from "@/lib/datos/backend/cliente";
import { usarMocks } from "@/lib/datos/fuente";

// Respuesta genérica: nunca decimos si el usuario existe o no (guía, sección Seguridad).
const ERROR_GENERICO = "Usuario o contraseña incorrectos";
const DEMASIADOS = "Demasiados intentos. Espera 15 minutos e intenta de nuevo.";

export async function POST(request: NextRequest) {
  const cuerpo = await request.json().catch(() => null);
  const datos = loginSchema.safeParse(cuerpo);
  if (!datos.success) {
    return NextResponse.json({ error: ERROR_GENERICO }, { status: 400 });
  }
  return usarMocks() ? entrarConDatosDePrueba(request, datos.data) : entrarConBackend(datos.data);
}

/**
 * Con el backend: él valida, cuenta los intentos (por usuario y por la IP que le reenviamos) y
 * firma el token. El token se guarda en la cookie HttpOnly; al navegador nunca llega.
 */
async function entrarConBackend({ perfil, usuario, password }: LoginInput) {
  try {
    const { token, expiresAt } = await llamarBackend<{ token: string; expiresAt: string }>(
      "/auth/login",
      { metodo: "POST", cuerpo: { perfil, usuario, password }, sinSesion: true },
    );
    const respuesta = NextResponse.json({ redirectTo: INICIO_ROL[perfil] });
    respuesta.cookies.set(COOKIE_SESION, token, opcionesCookieHasta(expiresAt));
    return respuesta;
  } catch (e) {
    if (e instanceof ErrorBackend && e.status === 401) {
      return NextResponse.json({ error: ERROR_GENERICO }, { status: 401 });
    }
    if (e instanceof ErrorBackend && e.status === 429) {
      return NextResponse.json({ error: DEMASIADOS }, { status: 429 });
    }
    return respuestaDeError(e);
  }
}

/** Con datos de prueba: usuarios en memoria y límite de intentos en memoria. */
async function entrarConDatosDePrueba(
  request: NextRequest,
  { perfil, usuario, password }: LoginInput,
) {
  const ip = ipDeLaCabecera(request.headers.get("x-forwarded-for")) ?? "local";
  const claves = [`ip:${ip}`, `usuario:${usuario.toLowerCase()}`];

  if (estaBloqueado(claves)) {
    return NextResponse.json({ error: DEMASIADOS }, { status: 429 });
  }

  const sesion = autenticarMock(perfil, usuario, password);
  if (!sesion) {
    registrarFallo(claves);
    return NextResponse.json({ error: ERROR_GENERICO }, { status: 401 });
  }

  limpiarIntentos(claves);
  const respuesta = NextResponse.json({ redirectTo: INICIO_ROL[sesion.rol] });
  respuesta.cookies.set(COOKIE_SESION, await firmarSesion(sesion), opcionesCookie);
  return respuesta;
}
