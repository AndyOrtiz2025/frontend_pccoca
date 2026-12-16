import { pluralPaquete } from "@/lib/presentacion";
import type { Comprobante, LineaComprobante } from "@/types/movimiento";

/** Datos fijos del negocio que salen en el comprobante. */
export const NEGOCIO = {
  nombre: "PC Coca",
  giro: "Librería · Tecnología · Servicios",
  lugar: "San Pedro Necta, Huehuetenango",
} as const;

const fechaHora = new Intl.DateTimeFormat("es-GT", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "America/Guatemala",
});
const partes = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "America/Guatemala",
});

/** Dígitos del número de comprobante: "000245". Si pasa de 999999 simplemente crece. */
const DIGITOS_COMPROBANTE = 6;

/** 245 → "000245". */
export function formatoNumeroComprobante(n: number): string {
  return String(n).padStart(DIGITOS_COMPROBANTE, "0");
}

/**
 * Lo que escribe la persona para buscar la venta → el número guardado. Acepta "245", "000245"
 * y "No. 000245"; devuelve null si no es un número.
 */
export function leerNumeroComprobante(texto: string): string | null {
  const limpio = texto
    .trim()
    .replace(/^no\.?\s*/i, "")
    .trim();
  if (!/^\d{1,9}$/.test(limpio)) return null;
  const n = Number(limpio);
  return n > 0 ? formatoNumeroComprobante(n) : null;
}

/**
 * Siguiente número libre después del último que se dio. Si por alguna razón ya existe (no
 * debería), sigue subiendo: el número de una venta nunca se repite.
 */
export function siguienteNumeroComprobante(ultimo: number, usados: Set<string>): number {
  let n = ultimo + 1;
  while (usados.has(formatoNumeroComprobante(n))) n++;
  return n;
}

/** "27/11/2026, 10:47 a. m." en hora de Guatemala. */
export function fechaComprobante(c: Pick<Comprobante, "fecha">): string {
  return fechaHora.format(new Date(c.fecha));
}

/** "comprobante-pc-coca-2026-11-27-1047-000245.pdf". */
export function nombreArchivoComprobante(c: Pick<Comprobante, "numero" | "fecha">): string {
  const p = Object.fromEntries(
    partes.formatToParts(new Date(c.fecha)).map((x) => [x.type, x.value]),
  );
  return `comprobante-pc-coca-${p.year}-${p.month}-${p.day}-${p.hour}${p.minute}-${c.numero}.pdf`;
}

/** "Lápiz Mongol (caja)". */
export function nombreLinea(l: LineaComprobante): string {
  return l.presentacion === "paquete"
    ? `${l.nombre} (${(l.nombrePaquete ?? "paquete").toLowerCase()})`
    : l.nombre;
}

/** "3 ×", o "15 metros ×" cuando se vendió por metro, yarda, pliego… */
export function cantidadLinea(l: LineaComprobante): string {
  if (!l.nombreUnidad) return `${l.cantidad}`;
  const u = l.cantidad === 1 ? l.nombreUnidad : pluralPaquete(l.nombreUnidad);
  return `${l.cantidad} ${u.toLowerCase()}`;
}

/** Total de artículos (unidades y paquetes). */
export function totalArticulos(c: Pick<Comprobante, "lineas">): number {
  return c.lineas.reduce((t, l) => t + l.cantidad, 0);
}
