/** Las tres líneas de producto (documentación, sección 5). */
export type Categoria = "libreria" | "tecnologia" | "varios";

export const ETIQUETA_CATEGORIA: Record<Categoria, string> = {
  libreria: "Librería",
  tecnologia: "Tecnología",
  varios: "Productos Varios",
};

/** Prefijo del código interno por categoría (ej. LIB-0034). */
export const PREFIJO_CODIGO: Record<Categoria, string> = {
  libreria: "LIB",
  tecnologia: "TEC",
  varios: "VAR",
};

/** Cómo se vende: por unidad suelta o por paquete cerrado (sección 11.5). */
export type Presentacion = "unidad" | "paquete";

/**
 * Descuento por volumen (sección 11.2): a partir de `desde` unidades, el precio por unidad baja a `precio`.
 * Solo Librería y Productos Varios. Tecnología tiene precios fijos.
 */
export interface Mayoreo {
  desde: number;
  precio: number;
}

/**
 * Datos extra de un producto que se compra empaquetado y se vende también suelto (sección 11.5).
 * Ej. lápiz Mongol: caja de 12 a Q 18, se vende la caja a Q 22 (Q 20 desde 5 cajas) y el lápiz a Q 2.
 */
export interface Fraccionable {
  unidadesPorPaquete: number;
  /** Cómo se llama el paquete de este producto: "Caja", "Bolsa", "Resma"… (por defecto "Paquete"). */
  nombrePaquete?: string;
  /**
   * ¿También se vende la caja completa? Ej. lápices: sí. Resistol: no, la caja solo se guarda
   * cerrada en bodega y se abre para vender por unidad. Si falta, es `true` (como antes).
   */
  vendeCaja?: boolean;
  /** Precio del paquete cerrado (0 si no se vende la caja). El precio por unidad es `Producto.precio`. */
  precioPaquete: number;
  /** Mayoreo por paquete: a partir de `desde` paquetes, cada uno cuesta `precio`. */
  mayoreoPaquete?: Mayoreo;
  /**
   * Código de barras de la caja/paquete (ej. "LIB-0045-P" o el del fabricante). Al escanearlo
   * se vende 1 caja; el `codigoBarras` del producto vende 1 unidad. Opcional.
   */
  codigoBarrasPaquete?: string;
  /**
   * Costo del paquete al proveedor (dato sensible). El costo por unidad (`Producto.costo`) se
   * calcula de aquí: costoPaquete ÷ unidadesPorPaquete.
   */
  costoPaquete?: number;
}

/**
 * Stock del producto.
 * - Simple: un solo contador.
 * - Fraccionable: paquetes cerrados + unidades sueltas del paquete abierto (dos contadores separados).
 */
export type Stock =
  | { tipo: "simple"; disponible: number }
  | { tipo: "fraccionable"; paquetes: number; sueltas: number };

/**
 * Cuándo avisa el semáforo, en unidades (lo define Paola u Oscar en cada producto):
 * - Bajo (rojo): con `bajo` unidades o menos (o agotado).
 * - Medio (naranja): con `medio` unidades o menos.
 * - Alto (verde): más de `medio`.
 */
export interface AlertaStock {
  bajo: number;
  medio: number;
}

/** Valores que se sugieren al crear un producto (Paola u Oscar los cambian). */
export const ALERTA_SUGERIDA: AlertaStock = { bajo: 7, medio: 20 };

/** Producto completo: lo que ven Paola (Librería/Varios) y Oscar (Tecnología). */
export interface Producto {
  id: string;
  /** Código interno único, ej. "LIB-0034". Se busca de forma exacta. */
  codigo: string;
  /** Código que lee el escáner. Por defecto es el mismo `codigo`; puede ser el EAN del fabricante. */
  codigoBarras: string;
  nombre: string;
  descripcion?: string;
  imagenUrl?: string;
  categoria: Categoria;
  subcategoria?: string;
  /**
   * Cómo se llama lo que se vende suelto: "Metro", "Yarda", "Pliego"… Si falta, es "Unidad".
   * Se usa en ventas, comprobantes y stock ("15 metros", "Quedan 120 metros").
   */
  nombreUnidad?: string;
  /** Precio normal por unidad (o por pieza si no es fraccionable). */
  precio: number;
  mayoreo?: Mayoreo;
  /** Costo de compra por unidad al proveedor. Dato sensible: el Empleado nunca lo recibe (sección 11.6). */
  costo?: number;
  /** Si se puede marcar como Consumo interno (sección 11.4). Nunca en Productos Varios. */
  aplicaConsumoInterno: boolean;
  fraccionable?: Fraccionable;
  stock: Stock;
  /** Semáforo: desde cuántas unidades es bajo y medio. Dato interno: el Empleado solo ve el color. */
  alerta: AlertaStock;
  proveedorId?: string;
  activo: boolean;
  /**
   * Unidades que quedan de compras anteriores con otro costo, las más viejas primero (se
   * venden primero). Las demás unidades son al `costo` actual. Dato interno.
   */
  lotes?: Lote[];
  /** Precio que entra solo cuando se acaben las unidades de `lotes` (lo programa Paola u Oscar). */
  precioProgramado?: PrecioProgramado;
}

/** Unidades de una compra anterior, con su costo por unidad. */
export interface Lote {
  unidades: number;
  costo: number;
}

export interface PrecioProgramado {
  /** Nuevo precio por unidad. */
  precio?: number;
  /** Nuevo precio por caja (si se vende la caja). */
  precioPaquete?: number;
  fecha: string;
  por: string;
}

/**
 * Lo que recibe el Empleado: sin costo, sin margen y sin cantidades exactas,
 * solo el semáforo y avisos para "Abrir nuevo paquete" (sección 8.1 y 11.1).
 */
export interface ProductoVenta extends Omit<
  Producto,
  "costo" | "stock" | "fraccionable" | "proveedorId" | "alerta" | "lotes" | "precioProgramado"
> {
  fraccionable?: Omit<Fraccionable, "costoPaquete">;
  disponibilidad: {
    nivel: NivelStock;
    agotado: boolean;
    /** Fraccionables: no quedan unidades sueltas (hay que abrir un paquete). */
    sinSueltas?: boolean;
    /** Fraccionables: no quedan paquetes cerrados. */
    sinPaquetes?: boolean;
  };
}

/** Semáforo: ok = alto (verde), bajo = medio (naranja), critico = bajo o agotado (rojo). */
export type NivelStock = "ok" | "bajo" | "critico";

export interface ResumenInventario {
  productos: number;
  valorCosto: number;
  valorVenta: number;
  /** Productos activos en rojo (stock bajo o agotado). */
  bajoStock: number;
  /** Margen promedio de los productos con costo (en %). */
  margenPromedio: number | null;
}

export interface ProductoParecido {
  id: string;
  codigo: string;
  nombre: string;
  activo: boolean;
  /** Mismo nombre (sin contar mayúsculas, tildes ni espacios de más). */
  igual: boolean;
}

export interface Margen {
  ganancia: number;
  /** Porcentaje sobre el precio de venta (ej. 45 = 45%). */
  porcentaje: number;
}

export interface Subcategoria {
  nombre: string;
  /** Productos de la categoría que la usan (activos e inactivos). */
  productos: number;
}
