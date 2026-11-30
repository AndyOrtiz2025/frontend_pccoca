import type { Comprobante } from "./movimiento";
import type { ProductoVenta } from "./producto";

export interface ResumenVentas {
  total: number;
  /** Cuántos comprobantes (ventas). */
  cantidad: number;
  /** Suma de cantidades vendidas (unidades, paquetes y cajas). */
  unidades: number;
  /** Las más recientes primero. */
  ultimas: Comprobante[];
}

export interface ResultadoVenta {
  /** null si el carrito solo tenía consumo interno o merma (no generan comprobante). */
  comprobante: Comprobante | null;
  consumos: number;
  mermas: number;
  /** Productos afectados, ya con el semáforo actualizado (vista Empleado). */
  productos: ProductoVenta[];
}
