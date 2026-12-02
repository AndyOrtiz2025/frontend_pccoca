import { z } from "zod";

/** Paola y Oscar solo mueven entre estos tres; "Entregado" lo marca el mostrador. */
export const cambioEstadoSchema = z.object({
  estado: z.enum(["recibido", "en_proceso", "listo"], { error: "Elige un estado" }),
});

export const notaProcesoSchema = z.object({
  texto: z
    .string()
    .trim()
    .min(2, { error: "Escribe la nota" })
    .max(300, { error: "Máximo 300 caracteres" }),
});

export const cobroSchema = z.object({
  total: z.coerce
    .number({ error: "Escribe cuánto cobrar" })
    .positive({ error: "Escribe cuánto cobrar" })
    .max(100_000, { error: "Revisa el monto" })
    .refine((n) => Math.round(n * 100) === n * 100, { error: "Máximo 2 decimales" }),
  detalle: z.string().trim().max(80, { error: "Máximo 80 caracteres" }).optional(),
});

export type CobroInput = z.infer<typeof cobroSchema>;

const texto = (que: string, max: number) =>
  z
    .string()
    .trim()
    .min(1, { error: `Escribe ${que}` })
    .max(max, { error: `Máximo ${max} caracteres` });

/** Datos de la tarjeta SAT que llena Paola al terminar el trámite. */
export const tarjetaSatSchema = z.object({
  nombre: texto("el nombre completo", 60),
  nit: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^\d{1,12}-?[\dK]$/, { error: "Revisa el NIT (números y, al final, un número o K)" }),
  contrasenaAgencia: texto("la contraseña de Agencia Virtual", 40),
  correo: z.email({ error: "Revisa el correo" }).trim().max(60, { error: "Máximo 60 caracteres" }),
  contrasenaCorreo: texto("la contraseña del correo", 40),
});
export type TarjetaSatInput = z.infer<typeof tarjetaSatSchema>;
