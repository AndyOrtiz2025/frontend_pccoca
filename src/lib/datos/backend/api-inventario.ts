import "server-only";
import type { Contrato } from "@/lib/datos/fuente";
import type * as Mock from "@/lib/datos/mock/api-inventario";
import { noConectado } from "./no-conectado";

/**
 * Inventario: valor a costo y a precio, stock bajo y mermas, contra el backend.
 *
 * TODO(backend): cada función se reemplaza por su llamada real con `llamarBackend` (./cliente.ts)
 * cuando el backend tenga ese módulo. Mientras, responden 503 "todavía no está conectada".
 */
export const obtenerInventario: Contrato<typeof Mock.obtenerInventario> =
  noConectado("obtenerInventario");
