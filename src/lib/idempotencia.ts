import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { usarMocks } from "@/lib/datos/fuente";
import { ReglaNegocioError } from "@/lib/errores";
import { almacen } from "@/lib/mocks/store";

/**
 * No registrar dos veces lo mismo (ventas, compras, devoluciones, abonos y pagos de cargos).
 *
 * La pantalla manda una `Idempotency-Key` por cada intento de confirmar. Si por un doble clic o un
 * reintento (se cortó el internet justo después de guardar) llega otra vez la misma clave:
 * - con los mismos datos → se devuelve el resultado de la primera vez, sin registrar nada;
 * - con otros datos → 409: esa clave ya se usó para otra cosa.
 *
 * Con datos de prueba lo hace aquí, en memoria; con el backend, la clave viaja en la cabecera y
 * es el backend quien lo cuida (ver `claveEnCurso`, que usa `llamarBackend`).
 */

/** Lo que dura guardada una operación: de sobra para cualquier reintento. */
export const DURACION_CLAVE_MS = 24 * 60 * 60 * 1000;

/** UUID u otra clave razonable: letras, números, "-" y "_", hasta 128. */
const PATRON_CLAVE = /^[A-Za-z0-9_-]{8,128}$/;

export const MENSAJE_CLAVE_REUSADA =
  "Esta operación ya se registró con otros datos. Revisa y vuelve a confirmar.";

/**
 * La clave de la cabecera. `undefined` si no viene (se registra normal, sin protección);
 * `null` si viene pero no es válida (la ruta responde 400).
 */
export function leerClave(request: Request): string | null | undefined {
  const clave = request.headers.get("idempotency-key");
  if (clave === null) return undefined;
  return PATRON_CLAVE.test(clave) ? clave : null;
}

const contexto = new AsyncLocalStorage<string>();

/** Clave de la operación que se está registrando ahora mismo (la manda `llamarBackend`). */
export function claveEnCurso(): string | undefined {
  return contexto.getStore();
}

/** Huella de los datos, sin importar el orden de las propiedades. */
function huella(datos: unknown): string {
  return JSON.stringify(datos, (_k, v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)))
      : v,
  );
}

export async function sinRepetir<T>(
  op: { operacion: string; clave: string | undefined; datos: unknown },
  registrar: () => Promise<T>,
  ahora = Date.now(),
): Promise<T> {
  if (!op.clave) return registrar();
  if (!usarMocks()) return contexto.run(op.clave, registrar);

  const guardadas = almacen().idempotencia;
  for (const [k, v] of guardadas) if (ahora - v.fecha > DURACION_CLAVE_MS) guardadas.delete(k);

  const llave = `${op.operacion}:${op.clave}`;
  const h = huella(op.datos);
  const previa = guardadas.get(llave);
  if (previa) {
    if (previa.huella !== h) throw new ReglaNegocioError(MENSAJE_CLAVE_REUSADA);
    // Si la primera todavía está en curso (los dos clics llegaron juntos), se espera a esa.
    return structuredClone(await previa.resultado) as T;
  }
  // Se aparta ANTES de registrar, para que una segunda llegada simultánea no registre otra vez.
  const resultado = registrar().then((r) => structuredClone(r));
  guardadas.set(llave, { huella: h, resultado, fecha: ahora });
  try {
    return structuredClone(await resultado);
  } catch (e) {
    // Si falla, no queda guardada: el reintento con la misma clave lo vuelve a intentar.
    guardadas.delete(llave);
    throw e;
  }
}
