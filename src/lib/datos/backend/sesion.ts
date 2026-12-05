import "server-only";
import type { Sesion } from "@/lib/auth/session";
import { ErrorBackend, llamarBackend } from "./cliente";

/**
 * La sesión según el backend, que la confirma contra su tabla de sesiones (vencida, cerrada,
 * 60 minutos sin uso, usuario desactivado…). null si ya no vale (401). Es una lectura: no la renueva.
 */
export async function sesionDelBackend(): Promise<Sesion | null> {
  try {
    return await llamarBackend<Sesion>("/auth/sesion");
  } catch (e) {
    if (e instanceof ErrorBackend && e.status === 401) return null;
    throw e;
  }
}
