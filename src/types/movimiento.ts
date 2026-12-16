import type { Presentacion } from "./producto";

/**
 * Tipos de movimiento de stock (secciones 8.7, 11.4 y 11.7):
 * - venta: ingreso, genera comprobante.
 * - consumo_interno: el negocio usa su insumo; descuenta stock, va a "Gastos de insumos".
 * - merma: producto dañado o vencido; descuenta stock, no es ingreso ni gasto. Motivo obligatorio.
 */
export type TipoMovimiento = "venta" | "consumo_interno" | "merma";

export const ETIQUETA_MOVIMIENTO: Record<TipoMovimiento, string> = {
  venta: "Venta",
  consumo_interno: "Consumo interno",
  merma: "Merma",
};

/** Una línea del carrito, tal como la arma el Empleado. */
export interface LineaCarrito {
  productoId: string;
  tipo: TipoMovimiento;
  presentacion: Presentacion;
  cantidad: number;
  /** Obligatorio en merma; opcional en consumo interno. */
  motivo?: string;
}

/** Línea del comprobante de venta interno (sección 11.3). */
export interface LineaComprobante {
  /** Para el historial del producto (aunque después le cambien el código). */
  productoId?: string;
  codigo: string;
  nombre: string;
  presentacion: Presentacion;
  /** Si se vendió por paquete: cómo se llama ("Caja", "Bolsa"…), para el comprobante. */
  nombrePaquete?: string;
  /** Si se vendió suelto y la unidad tiene nombre ("Metro", "Yarda"), para el comprobante. */
  nombreUnidad?: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
  /**
   * Parte del vale de descuento que le toca a esta línea (repartido según lo que vale cada una).
   * Lo que se cobró de verdad es `subtotal - descuento`.
   */
  descuento?: number;
}

export type Autorizador = "Paola" | "Oscar";

/** Vale de descuento sobre el total de la compra, autorizado por Paola u Oscar. */
export interface ValeDescuento {
  monto: number;
  autorizo: Autorizador;
  motivo: string;
}

/** Comprobante de venta interno: consumidor final, sin NIT, con fecha y hora (sección 11.3). */
export interface Comprobante {
  id: string;
  /**
   * Número que ve la gente ("000245"): correlativo, lo asigna el servidor al registrar la venta
   * y no se repite. Es aparte del id y no es un número de factura de la SAT.
   */
  numero: string;
  fecha: string;
  /** Nombre que se imprime: "Atendió: Carlos". */
  atendio: string;
  /** Usuario que vendió; con él cada empleado ve solo sus ventas. */
  usuario: string;
  lineas: LineaComprobante[];
  /** Antes del vale. Si no hubo vale es igual al total (y no se guarda). */
  subtotal?: number;
  /** Solo si hubo vale. Quién lo autorizó y por qué no sale en el ticket del cliente. */
  vale?: ValeDescuento;
  /** Lo que pagó el cliente. */
  total: number;
}
