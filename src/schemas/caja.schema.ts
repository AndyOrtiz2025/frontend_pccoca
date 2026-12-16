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

const textoOpcional = (max: number) =>
  z.preprocess(vacioComoNada, z.string().trim().max(max, `Máximo ${max} caracteres`).optional());

/**
 * Trámite que Paola hizo por su cuenta: del catálogo (`tramiteId`) o con nombre libre. "entregado":
 * el cliente ya pagó (en el local o por transferencia). "mostrador": queda Listo para que el
 * mostrador lo entregue y cobre lo que falta.
 */
export const tramitePaolaSchema = z
  .object({
    cliente: z
      .object({
        nombre: textoOpcional(100),
        telefono: z.preprocess(
          vacioComoNada,
          z
            .string()
            .trim()
            .regex(/^\d{4}-?\d{4}$/, "Teléfono de 8 dígitos (ej. 5412-8890)")
            .optional(),
        ),
      })
      .optional(),
    tramiteId: z.preprocess(vacioComoNada, z.string().optional()),
    nombre: textoOpcional(140),
    monto: dinero("Escribe cuánto costó").refine((n) => n > 0, "El monto debe ser mayor que cero"),
    modo: z.enum(["entregado", "mostrador"], {
      error: "Elige si ya lo entregaste o si lo entrega el mostrador",
    }),
    medio: z.preprocess(vacioComoNada, z.enum(["caja", "transferencia"]).optional()),
    anticipo: dineroOpcional("Escribe cuánto pagó"),
    medioAnticipo: z.preprocess(vacioComoNada, z.enum(["caja", "transferencia"]).optional()),
    dia: diaSchema.optional(),
    /** "Lo entrega el mostrador": avisarle que el cliente pagará después. */
    pagaraDespues: z.boolean().optional(),
  })
  .superRefine((t, ctx) => {
    if (!t.tramiteId && (!t.nombre || t.nombre.length < 2))
      ctx.addIssue({ code: "custom", message: "Escribe qué trámite fue", path: ["nombre"] });
    if (t.modo === "entregado" && !t.medio)
      ctx.addIssue({
        code: "custom",
        message: "Elige si pagó en el local o por transferencia",
        path: ["medio"],
      });
    if (t.modo === "mostrador" && t.anticipo) {
      if (t.anticipo > t.monto)
        ctx.addIssue({
          code: "custom",
          message: "Lo que ya pagó no puede ser más que el total",
          path: ["anticipo"],
        });
      if (!t.medioAnticipo)
        ctx.addIssue({
          code: "custom",
          message: "Elige cómo pagó lo que ya dejó",
          path: ["medioAnticipo"],
        });
    }
  });
export type TramitePaolaInput = z.infer<typeof tramitePaolaSchema>;

/**
 * Al entregar: pagó todo (sin cuerpo) o pagará después. Paga una parte (o nada) y lo que falta se
 * carga a su cuenta de Pendientes (la que ya tiene con ese nombre o una nueva).
 */
export const entregaSchema = z.object({
  pagaraDespues: z.literal(true),
  pagaAhora: dineroOpcional("Escribe cuánto paga ahora"),
  nuevaCuenta: z
    .string({ error: "Escribe el cliente de Pendientes" })
    .trim()
    .min(2, "Escribe el cliente de Pendientes")
    .max(100, "Máximo 100 caracteres"),
  telefono: z.preprocess(
    vacioComoNada,
    z
      .string()
      .trim()
      .regex(/^\d{4}-?\d{4}$/, "Teléfono de 8 dígitos (ej. 5412-8890)")
      .optional(),
  ),
});
export type EntregaInput = z.infer<typeof entregaSchema>;
