import type { Comprobante, LineaComprobante } from "./movimiento";
import type { ProductoVenta } from "./producto";

/** Días que tiene el cliente para devolver; después, solo con autorización de Paola u Oscar. */
export const PLAZO_DEVOLUCION_DIAS = 3;

/**
 * Cómo viene lo que devuelve el cliente:
 * - buen_estado: vuelve al stock.
 * - defectuoso: no vuelve al stock; se le reclama al proveedor.
 */
export type EstadoDevuelto = "buen_estado" | "defectuoso";

export const ETIQUETA_ESTADO_DEVUELTO: Record<EstadoDevuelto, string> = {
  buen_estado: "Buen estado",
  defectuoso: "Defectuoso",
};

export interface LineaDevuelta extends LineaComprobante {
  productoId: string;
  estado: EstadoDevuelto;
  /** Qué tenía (defectuoso) o por qué lo devuelve. */
  nota?: string;
}

/**
 * Devolución de un cliente. Nunca se devuelve dinero: lo devuelto queda como saldo a favor que se
 * usa completo en lo que se lleva (el mismo producto u otro); si se pasa, paga la diferencia.
 */
export interface Devolucion {
  id: string;
  /** Número que ve la gente ("D-000001"): correlativo, lo asigna el servidor y no se repite. */
  numero: string;
  fecha: string;
  atendio: string;
  usuario: string;
  /** Venta original, si trajo comprobante. */
  comprobanteId?: string;
  numeroCompra?: string;
  /** Día en que compró (AAAA-MM-DD, hora de Guatemala). */
  fechaCompra: string;
  /** Días que pasaron desde la compra. */
  dias: number;
  /** Fuera de plazo o boleta ya usada antes: quién lo autorizó y por qué. */
  autorizo?: { por: "Paola" | "Oscar"; motivo: string };
  /**
   * Con comprobante: qué devolución de esa boleta es (1 la primera, 2 si ya se había usado…).
   * La boleta original no cambia; sus devoluciones se buscan por este enlace.
   */
  vez?: number;
  devuelto: LineaDevuelta[];
  /** Saldo a favor: lo que vale lo devuelto. */
  saldo: number;
  llevo: LineaComprobante[];
  totalLlevo: number;
  /** Lo que pagó el cliente porque se llevó más de su saldo (0 si quedó exacto). */
  diferencia: number;
}

/** Lo que ya se hizo antes con una boleta (para avisar que ya se usó). */
export interface DevolucionAnterior {
  numero: string;
  fecha: string;
  atendio: string;
  autorizo?: Devolucion["autorizo"];
  devuelto: { nombre: string; cantidad: number; estado: EstadoDevuelto }[];
  llevo: { nombre: string; cantidad: number }[];
}

export interface VentaParaDevolucion {
  id: string;
  numero: string;
  fecha: string;
  atendio: string;
  dias: number;
  /** Devoluciones que ya se hicieron con esta boleta (vacío si nunca se usó). */
  anteriores: DevolucionAnterior[];
  lineas: {
    productoId: string;
    codigo: string;
    nombre: string;
    presentacion: Comprobante["lineas"][number]["presentacion"];
    nombrePaquete?: string;
    precioUnitario: number;
    vendidas: number;
    /** Lo que ya se devolvió en devoluciones anteriores de esta boleta. */
    devueltas: number;
    /** Lo que todavía se puede devolver (vendidas − ya devueltas). */
    disponibles: number;
  }[];
}

export interface ResultadoDevolucion {
  devolucion: Devolucion;
  /** Productos que cambiaron de stock, como los ve el Empleado (semáforo). */
  productos: ProductoVenta[];
}
