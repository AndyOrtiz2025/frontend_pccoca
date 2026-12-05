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

/** ¿Es el error de una parte que todavía no está conectada al backend? */
export function esNoConectado(e: unknown): boolean {
  return e instanceof ErrorBackend && (e.codigo ?? "").startsWith("NO_CONECTADO:");
}

/**
 * Para lo que comparten todas las pantallas (los números del menú, el catálogo del carrito):
 * mientras su módulo no esté conectado al backend, usa un valor vacío en vez de tumbar la pantalla.
 * Cualquier otro error (el backend no responde, sin permiso…) sí se lanza.
 */
export async function siNoEstaConectado<T>(promesa: Promise<T>, vacio: T): Promise<T> {
  try {
    return await promesa;
  } catch (e) {
    if (esNoConectado(e)) return vacio;
    throw e;
  }
}
