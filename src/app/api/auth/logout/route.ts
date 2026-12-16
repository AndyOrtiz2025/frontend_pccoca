import { NextResponse } from "next/server";
import { COOKIE_SESION } from "@/lib/auth/session";
import { llamarBackend } from "@/lib/datos/backend/cliente";
import { usarMocks } from "@/lib/datos/fuente";

export async function POST() {
  if (!usarMocks()) {
    // Cierra la sesión en el backend (el token deja de servir aunque alguien lo copiara).
    // Si falla (ya estaba cerrada, el backend no responde), igual se borra la cookie.
    await llamarBackend("/auth/logout", { metodo: "POST" }).catch(() => undefined);
  }
  const respuesta = NextResponse.json({ redirectTo: "/" });
  respuesta.cookies.delete(COOKIE_SESION);
  return respuesta;
}
