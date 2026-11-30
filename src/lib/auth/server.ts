import "server-only";
import { cookies } from "next/headers";
import { sesionVigente } from "@/lib/api-usuarios";
import { COOKIE_SESION, leerSesion, type Sesion } from "./session";

/** Lee la sesión del usuario en un componente de servidor (envolver en <Suspense>). */
export async function obtenerSesion(): Promise<Sesion | null> {
  const token = (await cookies()).get(COOKIE_SESION)?.value;
  const sesion = await leerSesion(token);
  // La firma no basta: también se revisa que la cuenta siga activa y con la misma contraseña.
  return sesion && (await sesionVigente(sesion));
}
