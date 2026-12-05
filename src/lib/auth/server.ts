import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { sesionVigente } from "@/lib/api-usuarios";
import { usarMocks } from "@/lib/datos/fuente";
import { sesionDelBackend } from "@/lib/datos/backend/sesion";
import { COOKIE_SESION, leerSesion, type Sesion } from "./session";

/**
 * Lee la sesión del usuario en un componente de servidor o una ruta /api (envolver en <Suspense>).
 *
 * - Con datos de prueba: se revisa la firma de la cookie y que la cuenta siga activa.
 * - Con el backend: se le pregunta a él (GET /auth/sesion), que revisa su tabla de sesiones.
 *   `cache` hace que sea UNA sola pregunta por página aunque varios componentes la pidan.
 */
export const obtenerSesion = cache(async (): Promise<Sesion | null> => {
  const token = (await cookies()).get(COOKIE_SESION)?.value;
  if (!token) return null;
  if (!usarMocks()) return sesionDelBackend();
  const sesion = await leerSesion(token);
  // La firma no basta: también se revisa que la cuenta siga activa y con la misma contraseña.
  return sesion && (await sesionVigente(sesion));
});
