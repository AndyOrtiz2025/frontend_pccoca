import { z } from "zod";

export const mesSchema = z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/, { error: "Mes no válido" });

/** Gasto del mes (agua, luz, una reparación…). */
export const gastoSchema = z.object({
  mes: mesSchema,
  nombre: z
    .string({ error: "Escribe qué gasto es" })
    .trim()
    .min(2, { error: "Escribe qué gasto es" })
    .max(60, { error: "Máximo 60 caracteres" }),
  monto: z.coerce
    .number({ error: "Escribe el monto" })
    .min(0, { error: "El monto no puede ser negativo" })
    .max(1_000_000, { error: "Revisa el monto" })
    .refine((n) => Math.round(n * 100) === n * 100, { error: "Máximo 2 decimales" }),
  /** Se repite cada mes (se copia al mes siguiente). */
  fijo: z.boolean().default(false),
});
export type GastoInput = z.infer<typeof gastoSchema>;
