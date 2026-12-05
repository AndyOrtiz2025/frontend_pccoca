import "server-only";
import type { Contrato } from "@/lib/datos/fuente";
import type * as Mock from "@/lib/datos/mock/api-inventario";
import type { Inventario } from "@/types/inventario";
import { llamarBackend } from "./cliente";

/**
 * Inventario: valor a costo y a precio, stock bajo y mermas del mes, contra el backend.
 * El backend devuelve el de quien lo pide (Paola: Librería y Varios; Oscar: Tecnología).
 */
export const obtenerInventario: Contrato<typeof Mock.obtenerInventario> = () =>
  llamarBackend<Inventario>("/inventario");
