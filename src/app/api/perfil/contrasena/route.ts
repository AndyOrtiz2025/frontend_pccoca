import { NextResponse } from "next/server";
import { cambiarMiContrasena } from "@/lib/api-usuarios";
import { exigirSesion, leerJson, respuestaDeError } from "@/lib/auth/respuestas";
import { COOKIE_SESION, firmarSesion, opcionesCookie } from "@/lib/auth/session";
import { cambiarContrasenaSchema } from "@/schemas/usuario.schema";

/**
 * Cambiar mi contraseña (Paola u Oscar) pidiendo la actual. Se renueva la cookie para seguir
 * dentro; las sesiones abiertas en otros aparatos se cierran.
 */
export async function POST(request: Request) {
  const sesion = await exigirSesion(["paola", "oscar"]);
  if (sesion instanceof NextResponse) return sesion;
  const datos = await leerJson(request, cambiarContrasenaSchema);
  if (datos instanceof NextResponse) return datos;
  try {
    const nueva = await cambiarMiContrasena(sesion, datos.actual, datos.nueva);
    const respuesta = NextResponse.json({ ok: true });
    respuesta.cookies.set(COOKIE_SESION, await firmarSesion(nueva), opcionesCookie);
    return respuesta;
  } catch (e) {
    return respuestaDeError(e);
  }
}
