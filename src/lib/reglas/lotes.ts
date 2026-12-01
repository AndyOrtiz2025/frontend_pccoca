import type { Lote, Presentacion, Producto } from "@/types/producto";
import { unidadesTotales } from "./inventario";
import { centavos } from "./dinero";

/**
 * Costo por lotes (lo primero que entra es lo primero que sale):
 * - `producto.lotes`: unidades de compras anteriores con su costo, las más viejas primero.
 * - Las demás unidades del stock son al `producto.costo` (el de la última compra).
 * Al vender se descuentan primero de los lotes viejos, así la ganancia usa el costo real.
 */

/** Unidades que quedan de compras anteriores (a otro costo). */
export function unidadesAnteriores(producto: Pick<Producto, "lotes">): number {
  return (producto.lotes ?? []).reduce((t, l) => t + l.unidades, 0);
}

/** Unidades de una cantidad en esa presentación (1 caja de 24 = 24). */
export function enUnidades(
  producto: Pick<Producto, "fraccionable">,
  presentacion: Presentacion,
  cantidad: number,
): number {
  return presentacion === "paquete"
    ? cantidad * (producto.fraccionable?.unidadesPorPaquete ?? 1)
    : cantidad;
}

/** Quita unidades de los lotes (los más viejos primero) y devuelve los lotes que quedan. */
function quitarDeLotes(lotes: Lote[], unidades: number): { quedan: Lote[]; costoTotal: number } {
  let falta = unidades;
  let costoTotal = 0;
  const quedan: Lote[] = [];
  for (const l of lotes) {
    const toma = Math.min(l.unidades, falta);
    costoTotal += toma * l.costo;
    falta -= toma;
    if (l.unidades - toma > 0) quedan.push({ ...l, unidades: l.unidades - toma });
  }
  return { quedan, costoTotal };
}

/**
 * Si las unidades bajaron por algo que no pasó por `consumirLotes`, los lotes no pueden
 * pasar del stock: se recortan quitando primero los más viejos.
 */
export function recortarLotes(producto: Producto): Producto {
  const total = unidadesTotales(producto);
  const sobran = unidadesAnteriores(producto) - total;
  if (sobran <= 0) return producto;
  return conLotes(producto, quitarDeLotes(producto.lotes ?? [], sobran).quedan);
}

function conLotes(producto: Producto, lotes: Lote[]): Producto {
  const copia = { ...producto };
  delete copia.lotes;
  return lotes.length ? { ...copia, lotes } : copia;
}

/** El precio programado entra cuando ya no quedan unidades de compras anteriores. */
function aplicarProgramado(producto: Producto): { producto: Producto; aplicado: boolean } {
  const pp = producto.precioProgramado;
  if (!pp || unidadesAnteriores(producto) > 0) return { producto, aplicado: false };
  const resto = cancelarProgramado(producto);
  const f = resto.fraccionable;
  return {
    producto: {
      ...resto,
      precio: pp.precio ?? resto.precio,
      fraccionable:
        f && pp.precioPaquete !== undefined ? { ...f, precioPaquete: pp.precioPaquete } : f,
    },
    aplicado: true,
  };
}

/**
 * Salen `unidades` del stock (venta, fiado, merma, consumo…): se toman primero de los lotes
 * viejos. Devuelve el costo por unidad de lo que salió (promedio si mezcla lotes) y si con
 * eso entró el precio programado.
 */
export function consumirLotes(
  producto: Producto,
  unidades: number,
): { producto: Producto; costoUnitario?: number; precioAplicado: boolean } {
  const lotes = producto.lotes ?? [];
  const deLotes = Math.min(unidades, unidadesAnteriores(producto));
  const { quedan, costoTotal } = quitarDeLotes(lotes, deLotes);
  const resto = unidades - deLotes;
  let costoUnitario = producto.costo;
  if (deLotes > 0) {
    // Sin costo actual, lo que no sale de lotes viejos se cuenta al mismo costo que ellos.
    costoUnitario =
      producto.costo === undefined
        ? centavos(costoTotal / deLotes)
        : centavos((costoTotal + resto * producto.costo) / unidades);
  }
  const r = aplicarProgramado(conLotes(producto, quedan));
  return { producto: r.producto, costoUnitario, precioAplicado: r.aplicado };
}

/**
 * Entra una compra con costo por unidad `costoNuevo`: lo que ya había al costo anterior pasa
 * a ser un lote viejo (si el costo cambió). Se llama ANTES de sumar lo comprado al stock.
 */
export function guardarLoteAnterior(producto: Producto, costoNuevo: number): Producto {
  const p = recortarLotes(producto);
  if (p.costo === undefined || p.costo === costoNuevo) return p;
  const alCostoActual = unidadesTotales(p) - unidadesAnteriores(p);
  if (alCostoActual <= 0) return p;
  return { ...p, lotes: [...(p.lotes ?? []), { unidades: alCostoActual, costo: p.costo }] };
}

/**
 * Programar el precio nuevo para cuando se acaben las unidades anteriores. Si ya no quedan,
 * se aplica de una vez (devuelve `aplicado: true`).
 */
export function programarPrecio(
  producto: Producto,
  presentacion: Presentacion,
  precio: number,
  fecha: string,
  por: string,
): { producto: Producto; aplicado: boolean } {
  const anterior = producto.precioProgramado;
  const programado = {
    ...anterior,
    ...(presentacion === "paquete" ? { precioPaquete: precio } : { precio }),
    fecha,
    por,
  };
  return aplicarProgramado({ ...recortarLotes(producto), precioProgramado: programado });
}

/** Quitar el precio programado: se queda el precio actual. */
export function cancelarProgramado(producto: Producto): Producto {
  const copia = { ...producto };
  delete copia.precioProgramado;
  return copia;
}
