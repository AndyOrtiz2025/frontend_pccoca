import { z } from "zod";
import { mesSchema } from "./reporte.schema";

/** Un campo vacío no es cero: se pide que lo escriban. */
const vacioComoNada = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);

const dinero = (mensaje: string) =>
  z.preprocess(
    vacioComoNada,
    z.coerce
      .number({ error: mensaje })
      .min(0, "El monto no puede ser negativo")
      .max(1_000_000, "Revisa el monto")
      .refine((n) => Math.round(n * 100) === n * 100, "Máximo 2 decimales"),
  );

export const diaSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha no válida");

/** Lo que entró por fuera del sistema (impresiones, copias…). */
export const externoSchema = z.object({
  concepto: z
    .string()
    .trim()
    .min(2, "Escribe de qué fue (ej. Impresiones)")
    .max(80, "Máximo 80 caracteres"),
  monto: dinero("Escribe el monto").refine((n) => n > 0, "El monto debe ser mayor que cero"),
});
export type ExternoInput = z.infer<typeof externoSchema>;

/** Lo que Paola contó al cerrar el día. */
export const cuadreSchema = z.object({
  fondo: dinero("Escribe el sencillo del fondo"),
  contado: dinero("Escribe cuánto efectivo hay"),
  transferencias: dinero("Escribe cuánto entró por transferencia").default(0),
  nota: z.string().trim().max(300, "Máximo 300 caracteres").optional(),
});
export type CuadreInput = z.infer<typeof cuadreSchema>;

/** Adelanto a un gasto del mes. */
export const adelantoSchema = z.object({
  mes: mesSchema,
  dia: diaSchema.optional(),
  monto: dinero("Escribe el monto").refine((n) => n > 0, "El adelanto debe ser mayor que cero"),
  deCaja: z.boolean().default(false),
});
export type AdelantoInput = z.infer<typeof adelantoSchema>;
