import type { Autorizador } from "./movimiento";
import type { Presentacion } from "./producto";

export type Dueno = "paola" | "oscar";

export interface GastoItem {
  id: string;
  nombre: string;
  monto: number;
  /** Se repite cada mes: el monto del mes anterior se copia solo. */
  fijo: boolean;
  /** Abonos que se fueron dando a este gasto (no se copian al mes siguiente). */
  adelantos?: AdelantoGasto[];
}

/** Un adelanto a un gasto. `deCaja`: el dinero salió de la caja ese día (el cuadre lo descuenta). */
export interface AdelantoGasto {
  id: string;
  /** AAAA-MM-DD */
  dia: string;
  monto: number;
  deCaja: boolean;
  registradoPor: string;
}

/** Un gasto en el reporte, con lo que ya se adelantó y lo que falta pagar. */
export interface GastoReporte extends GastoItem {
  adelantos: AdelantoGasto[];
  adelantado: number;
  pendiente: number;
}

export interface GastosMes {
  dueno: Dueno;
  /** AAAA-MM */
  mes: string;
  items: GastoItem[];
}

export interface FilaTop {
  productoId: string;
  codigo: string;
  nombre: string;
  /** En unidades (un paquete cuenta sus unidades). */
  cantidad: number;
  monto: number;
}

export interface ReporteMensual {
  dueno: Dueno;
  mes: string;
  /** Ventas por línea, ya con lo cobrado de pendientes y el efecto de las devoluciones. */
  lineas: { linea: string; monto: number }[];
  ventasProductos: number;
  /** Trámites (Paola) o servicios técnicos (Oscar) entregados en el mes. */
  servicios: { etiqueta: string; monto: number; cantidad: number };
  ingresos: number;
  costoVendido: number;
  gananciaProductos: number;
  /** Líneas vendidas sin costo configurado: la ganancia de esas no se puede calcular bien. */
  lineasSinCosto: number;
  gastos: {
    items: GastoReporte[];
    insumos: number;
    total: number;
    adelantado: number;
    pendiente: number;
  };
  /** Lo cobrado de Pendientes este mes (abonos y pagos); ya va sumado en las líneas. */
  cobradoPendientes: number;
  /** Solo Paola: lo que entró por fuera del sistema (impresiones…). Es del negocio, no suma a su ganancia. */
  externos?: { total: number };
  gananciaNeta: number;
  anterior: { ingresos: number; gananciaNeta: number };
  top: FilaTop[];
  sinMovimiento: { productoId: string; codigo: string; nombre: string }[];
  mermas: {
    lista: {
      fecha: string;
      nombre: string;
      presentacion: Presentacion;
      cantidad: number;
      motivo?: string;
      registradoPor: string;
      valor: number;
    }[];
    unidades: number;
    valor: number;
  };
  /** Vales de descuento del mes: solo la parte que cae en sus productos. */
  descuentos: {
    cantidad: number;
    total: number;
    porAutorizo: Record<Autorizador, number>;
    lista: {
      fecha: string;
      comprobanteId: string;
      monto: number;
      autorizo: Autorizador;
      motivo: string;
      atendio: string;
    }[];
  };
  devoluciones: {
    cantidad: number;
    valorDevuelto: number;
    defectuosos: number;
    diferenciaPagada: number;
    fueraDePlazo: number;
  };
  reclamos: {
    pendientes: number;
    valorPendiente: number;
    repuestos: number;
    reembolsado: number;
    perdida: number;
  };
  compras: { total: number; cantidad: number; porProveedor: { nombre: string; total: number }[] };
  /** Ventas de mostrador de cada empleado (solo las líneas de quien ve el reporte). */
  porEmpleado: { nombre: string; total: number; ventas: number }[];
  /** El día que más se vendió y el más flojo, entre los días con ventas (AAAA-MM-DD). */
  dias: { mejor?: DiaVentas; flojo?: DiaVentas };
}

export interface DiaVentas {
  dia: string;
  total: number;
  ventas: number;
}
