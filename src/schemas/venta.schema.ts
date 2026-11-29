import { z } from "zod";

/** Lo que manda el navegador al confirmar: qué y cuánto. NUNCA precios (los calcula el servidor). */
export const lineaCarritoSchema = z.object({
  productoId: z.string().min(1).max(50),
  tipo: z.enum(["venta", "consumo_interno", "merma"]),
  presentacion: z.enum(["unidad", "paquete"]),
  cantidad: z
    .number()
    .int("La cantidad debe ser entera")
    .positive()
    .max(10_000, "Revisa la cantidad: máximo 10,000"),
  motivo: z.string().trim().max(200).optional(),
});

const lineasSchema = z.array(lineaCarritoSchema).min(1, "El carrito está vacío").max(100);

const montoValeSchema = z
  .number({ error: "Escribe el monto del descuento" })
  .positive("Escribe el monto del descuento")
  .max(100_000, "Revisa el monto del descuento");

/** Vale de descuento: lo registra el empleado después de consultar con Paola u Oscar. */
export const valeSchema = z.object({
  monto: montoValeSchema,
  autorizo: z.enum(["Paola", "Oscar"], { error: "Elige quién autorizó el descuento" }),
  motivo: z
    .string()
    .trim()
    .min(3, "Escribe el motivo del descuento")
    .max(150, "El motivo es muy largo (máximo 150)"),
});
export type ValeInput = z.infer<typeof valeSchema>;

export const ventaSchema = z.object({
  lineas: lineasSchema,
  vale: valeSchema.optional(),
});

/** Revisar si un vale se puede dar, antes de confirmar la venta. */
export const revisarValeSchema = z.object({
  lineas: lineasSchema,
  monto: montoValeSchema,
});
export type VentaInput = z.infer<typeof ventaSchema>;
