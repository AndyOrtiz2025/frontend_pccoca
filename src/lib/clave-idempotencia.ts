/**
 * Claves para no registrar dos veces lo mismo (ver lib/idempotencia.ts en el servidor).
 *
 * Una clave por intento de confirmar: si se reintenta con los MISMOS datos (doble clic, se cortó
 * el internet) va la misma clave y el servidor no lo registra otra vez; si los datos cambian o la
 * operación ya salió bien, la siguiente lleva una clave nueva.
 */

/**
 * UUID v4 con `crypto.getRandomValues`, que (a diferencia de `crypto.randomUUID`) también existe
 * cuando se entra por la IP de la red local sin https.
 */
export function nuevaClave(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export interface ClavesIdempotencia {
  /** La clave para mandar estos datos: la misma mientras no cambien. */
  para(datos: unknown): string;
  /** Ya se registró: lo siguiente lleva clave nueva aunque los datos sean iguales. */
  olvidar(): void;
}

export function crearClaves(generar: () => string = nuevaClave): ClavesIdempotencia {
  let ultima: { huella: string; clave: string } | null = null;
  return {
    para(datos) {
      const huella = JSON.stringify(datos);
      if (ultima?.huella !== huella) ultima = { huella, clave: generar() };
      return ultima.clave;
    },
    olvidar() {
      ultima = null;
    },
  };
}
