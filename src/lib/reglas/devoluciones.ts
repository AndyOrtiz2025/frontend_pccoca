import { formatoNumeroComprobante } from "@/lib/comprobante";
import { PLAZO_DEVOLUCION_DIAS } from "@/types/devolucion";
import { diaDeGuatemala } from "@/lib/fechas";
import type { DevolucionesHoy } from "@/types/dashboard";
import type { Devolucion } from "@/types/devolucion";
import { centavos } from "./dinero";

/** Días de calendario entre dos días "AAAA-MM-DD" (hoy − compra). */
export function diasEntre(desde: string, hasta: string): number {
  const ms = Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}

/** Pasado el plazo (más de 3 días) necesita la autorización de Paola u Oscar. */
export const fueraDePlazo = (dias: number) => dias > PLAZO_DEVOLUCION_DIAS;

/**
 * Cómo va el cambio: lo que falta escoger para usar todo el saldo, o lo que el cliente paga
 * de más. Solo se puede cerrar cuando `falta` es 0.
 */
export function cuadreCambio(saldo: number, totalLlevo: number) {
  const d = centavos(totalLlevo - saldo);
  return { falta: d < 0 ? -d : 0, diferencia: d > 0 ? d : 0 };
}

/** 1 → "D-000001". Como el del comprobante, crece si pasa de 999999. */
export function formatoNumeroDevolucion(n: number): string {
  return `D-${formatoNumeroComprobante(n)}`;
}

/** Siguiente número libre después del último que se dio; nunca repite uno que ya existe. */
export function siguienteNumeroDevolucion(ultimo: number, usados: Set<string>): number {
  let n = ultimo + 1;
  while (usados.has(formatoNumeroDevolucion(n))) n++;
  return n;
}

/** "000019" o, si la boleta ya se había usado, "000019 (2.ª devolución)". */
export function boletaConVez(d: { numeroCompra?: string; vez?: number }): string {
  if (!d.numeroCompra) return "";
  return d.vez && d.vez > 1 ? `${d.numeroCompra} (${d.vez}.ª devolución)` : d.numeroCompra;
}

/** Cuántas devoluciones hubo hoy (hora de Guatemala) y cuánto saldo a favor se usó. */
export function resumenDevolucionesHoy(
  devoluciones: Pick<Devolucion, "fecha" | "saldo">[],
  ahora = new Date(),
): DevolucionesHoy {
  const hoy = diaDeGuatemala(ahora);
  const deHoy = devoluciones.filter((d) => diaDeGuatemala(d.fecha) === hoy);
  return { cantidad: deHoy.length, valor: centavos(deHoy.reduce((t, d) => t + d.saldo, 0)) };
}
