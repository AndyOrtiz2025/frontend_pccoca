import { z } from "zod";
import { OPCIONES_INSISTIR } from "@/lib/reglas/recordatorios";

const fechaSchema = z
  .string({ error: "Elige la fecha" })
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Elige la fecha");
const horaSchema = z
  .string({ error: "Elige la hora" })
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Elige la hora");

export const recordatorioSchema = z
  .object({
    titulo: z
      .string()
      .trim()
      .min(3, "Escribe qué te recuerdo (mínimo 3 letras)")
      .max(100, "El título es muy largo (máximo 100)"),
    nota: z.string().trim().max(500, "La nota es muy larga (máximo 500)").optional(),
    clienteId: z.string().max(60).optional(),
    fecha: fechaSchema,
    hora: horaSchema,
    repetir: z.object({
      unidad: z.enum(["una_vez", "dias", "semanas", "meses", "anios"]),
      cada: z
        .number({ error: "Escribe cada cuánto se repite" })
        .int("Escribe un número entero")
        .min(1, "Mínimo cada 1")
        .max(365, "Máximo 365"),
    }),
    insistirHoras: z
      .number()
      .refine((h) => (OPCIONES_INSISTIR as readonly number[]).includes(h), "Elige cada cuánto"),
  })
  .transform((d) => ({ ...d, nota: d.nota || undefined, clienteId: d.clienteId || undefined }));
export type RecordatorioInput = z.infer<typeof recordatorioSchema>;

export const posponerSchema = z.union([
  z.object({ opcion: z.enum(["1h", "3h", "manana"]) }),
  z.object({ fecha: fechaSchema, hora: horaSchema }),
]);
export type PosponerInput = z.infer<typeof posponerSchema>;
