import "server-only";
import type { Contrato } from "@/lib/datos/fuente";
import type * as Mock from "@/lib/datos/mock/api";
import type { ResultadoVenta } from "@/types/venta";
import { llamarBackend } from "./cliente";

/**
 * Ventas contra el backend. Solo se manda qué y cuánto: los precios, el tope del vale, el
 * número de comprobante y quién atendió los pone el servidor (con la sesión). La clave de
 * idempotencia de la ruta viaja sola en la cabecera.
 */
export const registrarVenta: Contrato<typeof Mock.registrarVenta> = (
  lineas,
  _vendedor,
  _ahora,
  vale,
) =>
  llamarBackend<ResultadoVenta>("/ventas", {
    metodo: "POST",
    cuerpo: { lineas, ...(vale && { vale }) },
  });

/** "¿Se puede dar este vale?": solo sí o no y el nuevo total, nunca el costo. */
export const revisarVale: Contrato<typeof Mock.revisarVale> = (lineas, monto) =>
  llamarBackend<{ subtotal: number; descuento: number; total: number }>("/ventas/vale", {
    metodo: "POST",
    cuerpo: { lineas, monto },
  });
