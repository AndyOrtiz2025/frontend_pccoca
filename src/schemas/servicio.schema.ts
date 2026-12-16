import { z } from "zod";
import { ICONOS_SERVICIO } from "@/types/servicio";
import { precioTramiteSchema } from "./tramite.schema";

const opcionSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(1, { error: "Escribe el nombre de la opción" })
    .max(40, { error: "Máximo 40 caracteres" }),
  precio: z
    .number({ error: "Escribe el precio de la opción" })
    .gt(0, { error: "El precio de la opción debe ser mayor a 0" })
    .max(100_000)
    .refine((n) => Math.round(n * 100) === n * 100, { error: "Máximo 2 decimales" }),
});

/**
 * Nuevo / Editar servicio técnico (solo Oscar). El precio es fijo, por rango o "según revisión";
 * o, si tiene opciones (ej. Office 6 meses / 1 año), cada opción con su precio.
 */
export const servicioSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(3, { error: "Escribe el nombre del servicio" })
    .max(100, { error: "Máximo 100 caracteres" }),
  descripcion: z
    .string()
    .trim()
    .max(300, { error: "Máximo 300 caracteres" })
    .transform((v) => v || undefined)
    .optional(),
  icono: z.enum(ICONOS_SERVICIO, { error: "Elige un ícono" }),
  precio: precioTramiteSchema,
  nota: z
    .string()
    .trim()
    .max(160, { error: "Máximo 160 caracteres" })
    .transform((v) => v || undefined)
    .optional(),
  opciones: z
    .array(opcionSchema)
    .max(10, { error: "Máximo 10 opciones" })
    .refine((os) => new Set(os.map((o) => o.nombre.toLowerCase())).size === os.length, {
      error: "Hay una opción repetida",
    })
    .default([]),
});
export type ServicioInput = z.infer<typeof servicioSchema>;
