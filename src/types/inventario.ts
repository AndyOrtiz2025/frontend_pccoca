import type { Categoria, NivelStock } from "./producto";
import type { Dueno } from "./reporte";

/** Cambio en el stock: cuántas unidades (simple o sueltas) y cuántos paquetes. */
export interface CambioStock {
  unidades: number;
  paquetes: number;
}

export type TipoEventoHistorial =
  | "venta"
  | "fiado"
  | "compra"
  | "merma"
  | "consumo_interno"
  | "abrir_paquete"
  | "reposicion"
  | "devolucion"
  | "cambio";

export interface EventoHistorial {
  fecha: string;
  tipo: TipoEventoHistorial;
  /** Ej. "Comprobante 3F2A9C1B", "Importadora Xela · FAC-8941", "Humedad". */
  detalle?: string;
  cambio: CambioStock;
  registradoPor: string;
  /** Cómo quedó el stock después de este movimiento. */
  despues: { unidades: number; paquetes: number };
}

export interface FilaInventario {
  productoId: string;
  codigo: string;
  nombre: string;
  categoria: Categoria;
  /** Todo en unidades (las cajas cerradas cuentan sus unidades). */
  unidades: number;
  /** "3 cajas + 5 sueltas" en fraccionables; vacío en los simples. */
  detalle?: string;
  nivel: NivelStock;
  /** Sin costo configurado no se puede saber cuánto vale a costo. */
  costo?: number;
  precio: number;
  valorCosto: number;
  valorPrecio: number;
}

export interface Inventario {
  dueno: Dueno;
  filas: FilaInventario[];
  valorCosto: number;
  valorPrecio: number;
  unidades: number;
  conteo: Record<"ok" | "bajo" | "agotado", number>;
  sinCosto: number;
  mermas: {
    lista: {
      fecha: string;
      nombre: string;
      cantidad: number;
      motivo?: string;
      registradoPor: string;
      valor: number;
    }[];
    valor: number;
  };
}
