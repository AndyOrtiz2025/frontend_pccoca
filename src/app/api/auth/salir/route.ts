import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_SESION } from "@/lib/auth/session";

/**
 * Sesión que ya no vale (le cambiaron la contraseña, lo desactivaron o lo eliminaron): borra la
 * cookie y manda a elegir perfil. Sin esto, el navegador rebotaba entre "/" y su inicio.
 */
export function GET(request: NextRequest) {
  const respuesta = NextResponse.redirect(new URL("/", request.url));
  respuesta.cookies.delete(COOKIE_SESION);
  return respuesta;
}
