import { nivelStock } from "@/lib/stock";
import type { NivelStock, Presentacion, Producto, ProductoVenta, Stock } from "@/types/producto";

export class StockInsuficienteError extends Error {
  constructor(message = "No hay suficiente stock") {
    super(message);
    this.name = "StockInsuficienteError";
  }
}

/** Unidades totales disponibles (en fraccionables: paquetes × unidades + sueltas). */
export function unidadesDisponibles(stock: Stock, unidadesPorPaquete = 1): number {
  return stock.tipo === "simple"
    ? stock.disponible
    : stock.paquetes * unidadesPorPaquete + stock.sueltas;
}

type ConStock = Pick<Producto, "stock" | "fraccionable">;

/** ¿Se vende la caja completa? (lápices: sí; Resistol: no, la caja solo se guarda en bodega). */
export function vendeCaja(producto: Pick<Producto, "fraccionable">): boolean {
  return !!producto.fraccionable && producto.fraccionable.vendeCaja !== false;
}

/** Cajas cerradas guardadas en bodega de un producto que NO vende la caja (0 en los demás). */
export function cajasEnBodega(producto: ConStock): number {
  return producto.stock.tipo === "fraccionable" && producto.fraccionable && !vendeCaja(producto)
    ? producto.stock.paquetes
    : 0;
}

/** Todas las unidades que hay (en el estante y en cajas cerradas). */
export function unidadesTotales(producto: ConStock): number {
  return unidadesDisponibles(producto.stock, producto.fraccionable?.unidadesPorPaquete ?? 1);
}

/**
 * Unidades a la venta: si la caja no se vende, solo lo que está abierto en el estante
 * (las cajas de bodega no cuentan hasta que se abren). En los demás, todo.
 */
export function unidadesALaVenta(producto: ConStock): number {
  if (producto.stock.tipo === "fraccionable" && producto.fraccionable && !vendeCaja(producto)) {
    return producto.stock.sueltas;
  }
  return unidadesTotales(producto);
}

/**
 * Semáforo de un producto completo (sección 11.1), con lo que hay a la venta. Con cajas en
 * bodega puede estar en rojo aunque no haga falta pedir: toca abrir cajas.
 */
export function nivelProducto(producto: ConStock & Pick<Producto, "alerta">): NivelStock {
  return nivelStock(unidadesALaVenta(producto), producto.alerta);
}

/** Semáforo para pedir al proveedor: cuenta también las cajas cerradas de bodega. */
export function nivelParaPedir(producto: ConStock & Pick<Producto, "alerta">): NivelStock {
  return nivelStock(unidadesTotales(producto), producto.alerta);
}

/**
 * Descuenta stock por una venta, consumo interno, merma o pendiente.
 * En fraccionables cada presentación descuenta de su propio contador; nunca abre paquetes sola.
 */
export function descontarStock(stock: Stock, presentacion: Presentacion, cantidad: number): Stock {
  if (!Number.isInteger(cantidad) || cantidad <= 0)
    throw new Error("La cantidad debe ser un entero mayor a 0");

  if (stock.tipo === "simple") {
    if (presentacion === "paquete") throw new Error("Este producto no se vende por paquete");
    if (cantidad > stock.disponible) throw new StockInsuficienteError();
    return { ...stock, disponible: stock.disponible - cantidad };
  }

  if (presentacion === "paquete") {
    if (cantidad > stock.paquetes)
      throw new StockInsuficienteError("No hay suficientes paquetes cerrados");
    return { ...stock, paquetes: stock.paquetes - cantidad };
  }
  if (cantidad > stock.sueltas) {
    throw new StockInsuficienteError(
      "No alcanzan las unidades sueltas. Abre un nuevo paquete desde el producto.",
    );
  }
  return { ...stock, sueltas: stock.sueltas - cantidad };
}

/** Suma stock al registrar una compra o reabastecimiento (solo Paola y Oscar). */
export function sumarStock(stock: Stock, presentacion: Presentacion, cantidad: number): Stock {
  if (!Number.isInteger(cantidad) || cantidad <= 0)
    throw new Error("La cantidad debe ser un entero mayor a 0");
  if (stock.tipo === "simple") return { ...stock, disponible: stock.disponible + cantidad };
  return presentacion === "paquete"
    ? { ...stock, paquetes: stock.paquetes + cantidad }
    : { ...stock, sueltas: stock.sueltas + cantidad };
}

/**
 * "Abrir cajas" (sección 11.5): resta `cantidad` paquetes cerrados y suma sus unidades a las
 * sueltas. No es venta ni gasto, solo una conversión de formato. Lo puede hacer cualquier rol.
 */
export function abrirPaquete(stock: Stock, unidadesPorPaquete: number, cantidad = 1): Stock {
  if (stock.tipo !== "fraccionable") throw new Error("Este producto no se vende por paquete");
  if (!Number.isInteger(cantidad) || cantidad <= 0)
    throw new Error("La cantidad debe ser un entero mayor a 0");
  if (stock.paquetes <= 0)
    throw new StockInsuficienteError("No quedan paquetes cerrados para abrir");
  if (cantidad > stock.paquetes) {
    throw new StockInsuficienteError(
      stock.paquetes === 1
        ? "Solo queda 1 cerrado para abrir"
        : `Solo quedan ${stock.paquetes} cerrados para abrir`,
    );
  }
  return {
    ...stock,
    paquetes: stock.paquetes - cantidad,
    sueltas: stock.sueltas + unidadesPorPaquete * cantidad,
  };
}

/**
 * Lo que recibe el Empleado (secciones 8.1 y 11.6). Se arma con una lista de campos PERMITIDOS:
 * si mañana se agrega un dato sensible a Producto, no se filtra al navegador por accidente.
 * Se usa en el servidor, antes de mandar los datos al navegador.
 */
export function aVistaEmpleado(producto: Producto): ProductoVenta {
  const { stock, fraccionable } = producto;
  const u = fraccionable?.unidadesPorPaquete ?? 1;
  return {
    id: producto.id,
    codigo: producto.codigo,
    codigoBarras: producto.codigoBarras,
    nombre: producto.nombre,
    descripcion: producto.descripcion,
    imagenUrl: producto.imagenUrl,
    categoria: producto.categoria,
    subcategoria: producto.subcategoria,
    nombreUnidad: producto.nombreUnidad,
    precio: producto.precio,
    mayoreo: producto.mayoreo,
    aplicaConsumoInterno: producto.aplicaConsumoInterno,
    activo: producto.activo,
    fraccionable: fraccionable && {
      unidadesPorPaquete: fraccionable.unidadesPorPaquete,
      nombrePaquete: fraccionable.nombrePaquete,
      vendeCaja: fraccionable.vendeCaja,
      precioPaquete: fraccionable.precioPaquete,
      mayoreoPaquete: fraccionable.mayoreoPaquete,
      codigoBarrasPaquete: fraccionable.codigoBarrasPaquete,
    },
    disponibilidad: {
      nivel: nivelProducto(producto),
      agotado: unidadesDisponibles(stock, u) <= 0,
      ...(stock.tipo === "fraccionable" && {
        sinSueltas: stock.sueltas <= 0,
        sinPaquetes: stock.paquetes <= 0,
      }),
    },
  };
}
