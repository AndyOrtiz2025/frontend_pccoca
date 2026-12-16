import { z } from "zod";

/** Comentario del Empleado para Paola u Oscar (documentación, sección 8.6). */
export const comentarioSchema = z.object({
  para: z.enum(["paola", "oscar"], { error: "Elige para quién es el comentario" }),
  mensaje: z.string().trim().min(3, "Escribe el comentario").max(500, "Máximo 500 caracteres"),
});
export type ComentarioInput = z.infer<typeof comentarioSchema>;

/** Nota del block de notas. */
export const notaPersonalSchema = z.object({
  titulo: z
    .string({ error: "Escribe el título" })
    .trim()
    .min(1, { error: "Escribe el título" })
    .max(80, { error: "Máximo 80 caracteres" }),
  contenido: z
    .string({ error: "Escribe la nota" })
    .trim()
    .min(1, { error: "Escribe la nota" })
    .max(2000, { error: "Máximo 2000 caracteres" }),
});
export type NotaPersonalInput = z.infer<typeof notaPersonalSchema>;
