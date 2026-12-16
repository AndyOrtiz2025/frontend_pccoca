import type { LineaComprobante } from "@/types/movimiento";
import { centavos } from "./dinero";

/**
 * Lo que ve el empleado cuando el vale deja la venta en pérdida. No dice costos ni ganancias:
 * el empleado nunca los ve, solo sabe que así no se puede.
 */
export const DESCUENTO_NO_FACTIBLE =
  "Este descuento no es factible para la empresa. Consulta con Paola u Oscar.";

/**
 * ¿Se puede dar este vale? Es un monto en quetzales sobre el total de la compra.
 * - Tiene que haber algo que se cobre y el vale no puede ser mayor o igual al total.
 * - Con el vale, lo cobrado no puede quedar por debajo de lo que costó (último costo de compra).
 */
export function validarVale(subtotal: number, costo: number, monto: number): string | null {
  if (subtotal <= 0) return "El vale solo se aplica a productos que se cobran";
  if (!(monto > 0)) return "Escribe el monto del descuento";
  if (centavos(monto) !== monto) return "El monto solo puede tener centavos (2 decimales)";
  if (monto >= subtotal) return "El descuento no puede ser igual o mayor al total";
  if (centavos(subtotal - monto) < centavos(costo)) return DESCUENTO_NO_FACTIBLE;
  return null;
}

/**
 * Reparte el vale entre las líneas según lo que vale cada una, al centavo. Lo que sobra del
 * redondeo va a la línea más grande, así la suma siempre da el vale exacto. Sirve para que cada
 * reporte (Paola u Oscar) reste solo su parte y para devolver lo que de verdad se pagó.
 */
export function repartirVale(subtotales: number[], monto: number): number[] {
  const total = subtotales.reduce((t, s) => t + s, 0);
  if (total <= 0 || monto <= 0) return subtotales.map(() => 0);
  const partes = subtotales.map((s) => Math.floor(((monto * s) / total) * 100 + 1e-6) / 100);
  const resto = centavos(monto - partes.reduce((t, p) => t + p, 0));
  const mayor = subtotales.indexOf(Math.max(...subtotales));
  partes[mayor] = centavos(partes[mayor]! + resto);
  return partes.map(centavos);
}

/** Lo que el cliente pagó de verdad por la línea (ya con su parte del vale). */
export function cobradoDeLinea(l: Pick<LineaComprobante, "subtotal" | "descuento">): number {
  return centavos(l.subtotal - (l.descuento ?? 0));
}

/** Precio por unidad que pagó de verdad (para devoluciones con comprobante). */
export function precioPagado(
  l: Pick<LineaComprobante, "subtotal" | "descuento" | "cantidad" | "precioUnitario">,
): number {
  return l.descuento ? centavos(cobradoDeLinea(l) / l.cantidad) : l.precioUnitario;
}
