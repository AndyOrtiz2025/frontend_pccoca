import { NextResponse, type NextRequest } from "next/server";
import { MENSAJE_ORIGEN_NO_PERMITIDO, origenPermitido } from "@/lib/auth/origen";
import { INICIO_ROL, rolDeRuta } from "@/lib/auth/roles";
import { COOKIE_SESION, leerSesion } from "@/lib/auth/session";

/**
 * Revisión rápida de la sesión antes de cada página (guía de Next.js: "optimistic checks").
 * - Sin sesión en una ruta de rol → a la pantalla de perfiles.
 * - Con sesión de otro rol → a su propio inicio (un empleado no entra a /paola).
 * - Con sesión en las pantallas de acceso → a su inicio.
 * Ocultar algo en pantalla no basta: el backend vuelve a validar cada petición.
 *
 * En las rutas /api solo revisa que lo que cambia datos venga de PC Coca (CSRF, ver
 * lib/auth/origen.ts); la sesión y el rol los revisa cada ruta.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/api/")) {
    if (!origenPermitido(request.method, request.headers, request.url)) {
      return NextResponse.json({ error: MENSAJE_ORIGEN_NO_PERMITIDO }, { status: 403 });
    }
    return NextResponse.next();
  }
  const sesion = await leerSesion(request.cookies.get(COOKIE_SESION)?.value);
  const rolRuta = rolDeRuta(pathname);

  if (rolRuta) {
    if (!sesion) return NextResponse.redirect(new URL("/", request.url));
    if (sesion.rol !== rolRuta) {
      return NextResponse.redirect(new URL(INICIO_ROL[sesion.rol], request.url));
    }
    return NextResponse.next();
  }

  const esAcceso =
    pathname === "/" ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/recuperar") ||
    pathname.startsWith("/restablecer");
  if (esAcceso && sesion) {
    return NextResponse.redirect(new URL(INICIO_ROL[sesion.rol], request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/login/:path*",
    "/recuperar",
    "/restablecer",
    "/empleado/:path*",
    "/paola/:path*",
    "/oscar/:path*",
    "/api/:path*",
  ],
};
