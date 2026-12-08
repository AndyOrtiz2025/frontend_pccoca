import { z } from "zod";
import { mesSchema } from "./reporte.schema";

/** Un campo vacío no es cero: se pide que lo escriban. */
const vacioComoNada = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);

const numero = (mensaje: string) =>
  z.coerce
    .number({ error: mensaje })
    .min(0, "El monto no puede ser negativo")
    .max(1_000_000, "Revisa el monto")
    .refine((n) => Math.round(n * 100) === n * 100, "Máximo 2 decimales");

const dinero = (mensaje: string) => z.preprocess(vacioComoNada, numero(mensaje));

/** Si lo dejan vacío, no se guarda. */
const dineroOpcional = (mensaje: string) => z.preprocess(vacioComoNada, numero(mensaje).optional());

export const diaSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha no válida");

/** El cierre de Paola: con cuánto abrió, cuánto recaudó y con cuánto abrirá mañana. */
export const cuadreSchema = z
  .object({
    fondo: dinero("Escribe con cuánto abriste caja hoy"),
    contado: dinero("Escribe cuánto recaudaron en caja"),
    transferencias: dinero("Escribe cuánto entró por transferencia").default(0),
    aperturaManana: dineroOpcional("Escribe con cuánto abrirás caja mañana"),
    nota: z.string().trim().max(300, "Máximo 300 caracteres").optional(),
  })
  .refine((c) => c.aperturaManana === undefined || c.aperturaManana <= c.contado, {
    message: "No puedes dejar para mañana más de lo que hay en caja",
    path: ["aperturaManana"],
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
