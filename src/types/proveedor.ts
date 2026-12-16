import type { Categoria, NivelStock, Presentacion } from "./producto";

/** Días de la semana (0 = domingo), para "Pasa los martes y viernes". */
export const DIAS_SEMANA = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];

/** Proveedor de productos (pantallas 17 y 18). Nunca se borra: se inactiva. */
export interface Proveedor {
  id: string;
  nombre: string;
  nit?: string;
  /** Persona con quien se trata (vendedor, representante). */
  contacto?: string;
  telefono?: string;
  correo?: string;
  direccion?: string;
  /** Días en que pasa a dejar pedidos (0 = domingo … 6 = sábado). */
  diasVisita?: number[];
  /** Qué líneas surte: Librería, Varios y/o Tecnología. */
  surte: Categoria[];
  notas?: string;
  activo: boolean;
}

/** Una línea de la compra: lo que llegó bueno y lo que llegó dañado. */
export interface LineaCompra {
  productoId: string;
  /** Por caja/paquete o por unidad. */
  presentacion: Presentacion;
  /** Lo que entra al stock. */
  cantidad: number;
  /** Lo que llegó dañado: no entra al stock y queda como reclamo al proveedor. */
  danadas: number;
  /** Costo de una unidad o de una caja, según la presentación. */
  costoUnitario: number;
  /** Lo que se pagó por la línea (buenas + dañadas). */
  subtotal: number;
}

/** Compra al proveedor (pantalla 19): la llegada de mercadería. Siempre al contado. */
export interface Compra {
  id: string;
  proveedorId: string;
  /** Fecha y hora en que se recibió. */
  fecha: string;
  /** Número de factura o envío del proveedor (opcional). */
  factura?: string;
  lineas: LineaCompra[];
  total: number;
  registradoPor: string;
}

export type EstadoReclamo = "pendiente" | "repuesto" | "reembolsado" | "perdida";

export const ETIQUETA_RECLAMO: Record<EstadoReclamo, string> = {
  pendiente: "Pendiente",
  repuesto: "Nos repusieron",
  reembolsado: "Nos devolvieron el dinero",
  perdida: "Pérdida",
};

/**
 * Producto dañado que se le reclama al proveedor (llegó así en una compra; luego también
 * los defectuosos que devuelvan los clientes). Se resuelve con reposición, reembolso o pérdida.
 */
export interface Reclamo {
  id: string;
  proveedorId: string;
  compraId?: string;
  /** Defectuoso que devolvió un cliente. */
  devolucionId?: string;
  productoId: string;
  presentacion: Presentacion;
  cantidad: number;
  /** Lo que costó cada uno: sirve para el reembolso y para calcular la pérdida. */
  costoUnitario: number;
  motivo?: string;
  fecha: string;
  estado: EstadoReclamo;
  resolucion?: { fecha: string; por: string; monto?: number; nota?: string };
}

export interface AvisoCosto {
  productoId: string;
  nombre: string;
  presentacion: Presentacion;
  antes: number;
  ahora: number;
  /** Precio de venta actual de esa presentación (para proponer uno nuevo). */
  precio: number;
  /** Ganancia con el precio actual y el costo nuevo (negativa = vende bajo el costo). */
  ganancia: number;
  porcentaje: number;
  /**
   * Unidades que quedan de compras anteriores (a otro costo). Si hay, se puede programar el
   * precio nuevo para cuando se acaben.
   */
  anteriores?: number;
  /** Precio ya programado para cuando se acaben las anteriores (de esta presentación). */
  programado?: number;
}

export interface ResumenProveedor extends Proveedor {
  ultimaCompra?: string;
  /** Total comprado en el mes en curso y cuántas compras. */
  totalMes: number;
  comprasMes: number;
  reclamosPendientes: number;
}

export interface CompraDetallada extends Compra {
  lineas: (Compra["lineas"][number] & { nombre: string; codigo: string; nombrePaquete?: string })[];
}

export interface ReclamoDetallado extends Reclamo {
  nombre: string;
  nombrePaquete?: string;
  factura?: string;
}

export interface DetalleProveedor {
  proveedor: ResumenProveedor;
  compras: CompraDetallada[];
  reclamos: ReclamoDetallado[];
  /** Compras registradas en el año en curso. */
  comprasAnio: number;
  /** Productos que tienen a este proveedor o que se le han comprado. */
  productosQueSurte: number;
  /** Pedidos que todavía se esperan de este proveedor. */
  pedidosAbiertos: { id: string; numero: string; fecha: string; porLlegar: number }[];
  /** Todo lo que se le compra a este proveedor, con el último costo y el de los demás. */
  productos: ProductoDeProveedor[];
}

/** Un producto que se le compra a un proveedor (Nuevo pedido y detalle del proveedor). */
export interface ProductoDeProveedor {
  productoId: string;
  nombre: string;
  codigo: string;
  /** Cómo se le compra (la de su última compra; si nunca, caja si viene en caja). */
  presentacion: Presentacion;
  nombrePaquete?: string;
  /** Último costo que nos dio ESTE proveedor y cuándo (sin fecha: el costo guardado del producto). */
  costo?: number;
  fecha?: string;
  /** Semáforo para pedir (cuenta también lo que hay en bodega). */
  nivel: NivelStock;
  agotado: boolean;
  /** Lo que nos cobraron otros proveedores la última vez (misma presentación). */
  otros: { proveedorId: string; proveedor: string; costo: number; fecha: string }[];
}

export interface ResultadoCompra {
  compra: Compra;
  /** Productos cuyo costo cambió, con la ganancia que queda con el precio actual. */
  avisos: AvisoCosto[];
  reclamos: number;
}
