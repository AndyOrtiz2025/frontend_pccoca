import type { EnProceso } from "./proceso";
import type { NivelStock } from "./producto";
import type { Dueno } from "./reporte";
import type { ResumenVentas } from "./venta";

export interface ResumenEmpleado {
  ventas: ResumenVentas;
  /** Trámites y servicios listos para entregar, los más antiguos primero (esperan más). */
  listos: EnProceso[];
  /** Total que deben los clientes en Pendientes y cuántas cuentas tienen saldo. */
  porCobrar: { total: number; cuentas: number };
  /** Devoluciones de hoy en la tienda: cuántas y cuánto saldo a favor se usó. */
  devolucionesHoy: DevolucionesHoy;
}

export interface DevolucionesHoy {
  cantidad: number;
  valor: number;
}

export interface VentaEmpleado {
  nombre: string;
  total: number;
  ventas: number;
}

export interface ResumenDia {
  /** AAAA-MM-DD */
  dia: string;
  total: number;
  ventas: number;
  /** Unidades vendidas (un paquete cuenta sus unidades). */
  unidades: number;
  porEmpleado: VentaEmpleado[];
  /** Lo más vendido del día. */
  productos: { nombre: string; cantidad: number; total: number }[];
  consumos: { nombre: string; cantidad: number; motivo?: string; registradoPor: string }[];
  mermas: { nombre: string; cantidad: number; motivo?: string; registradoPor: string }[];
  entradas: number;
  /** Lo que se entregó ese día: trámites para Paola, servicios técnicos para Oscar. */
  entregados: {
    id: string;
    cliente: string;
    nombre: string;
    cobrado: number;
    entregadoPor: string;
    fecha: string;
    /** Lo que quedó debiendo: se cargó a su cuenta de Pendientes. */
    fiado?: number;
  }[];
}

export interface DashboardAdmin {
  dueno: Dueno;
  hoy: { total: number; ventas: number };
  /** Ventas de ayer, para comparar con hoy. */
  ayer: { total: number; ventas: number };
  enProceso: { total: number; listos: number };
  entradasSinLeer: number;
  comentariosPorAtender: number;
  stockBajo: {
    productoId: string;
    nombre: string;
    codigo: string;
    unidades: number;
    nivel: NivelStock;
    /**
     * Solo productos cuya caja no se vende: cajas cerradas en bodega ("Abre cajas" si hay,
     * "pide al proveedor" si es 0) y cómo se llaman.
     */
    bodega?: { cajas: number; nombre: string };
  }[];
  proveedoresHoy: { id: string; nombre: string; telefono?: string }[];
  reclamosPendientes: number;
  /** Devoluciones de hoy que tocan productos de sus categorías. */
  devolucionesHoy: DevolucionesHoy;
  /** Recordatorios que ya tocan (lo más viejo primero). */
  recordatorios: { id: string; titulo: string; proxima: string }[];
  resumen: ResumenDia;
  /** Pedidos al proveedor que todavía no llegan completos. */
  pedidosPorRecibir: number;
  /** Trámites o servicios con más de 7 días que todavía no están listos. */
  atrasados: number;
  /** Solo Paola: lo que deben los clientes en Pendientes. */
  porCobrar?: { total: number; cuentas: number };
  /** Los 10 más vendidos desde que se usa el sistema (unidades y lo cobrado). */
  topProductos: { nombre: string; cantidad: number; total: number }[];
  /** Lo vendido (líneas propias) en cada uno de los últimos 7 días, del más viejo a hoy. */
  ventasSemana: { dia: string; total: number }[];
  /** Productos activos que no se han vendido en los últimos 30 días (los primeros 6). */
  sinMovimiento: {
    total: number;
    productos: { id: string; nombre: string; codigo: string; stock: number }[];
  };
}
