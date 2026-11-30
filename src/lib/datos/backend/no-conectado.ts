import "server-only";
import { ErrorBackend } from "./cliente";

/**
 * Función del backend que todavía no existe. Responde 503 con un mensaje claro, para que se note
 * qué parte falta conectar si se prueba con `USE_MOCKS=false` antes de tiempo.
 * Se reemplaza por la llamada real cuando el backend tenga ese módulo.
 */
export function noConectado(nombre: string) {
  return async (): Promise<never> => {
    throw new ErrorBackend(
      503,
      "Esta parte todavía no está conectada al backend.",
      undefined,
      `NO_CONECTADO:${nombre}`,
    );
  };
}
