import { z } from "zod";

/** Reglas de contraseña (para todos): de 8 a 24, con al menos una letra y un número. */
export const MIN_CONTRASENA = 8;
export const MAX_CONTRASENA = 24;

export const contrasenaSchema = z
  .string({ error: "Escribe la contraseña" })
  .min(MIN_CONTRASENA, `Mínimo ${MIN_CONTRASENA} caracteres`)
  .max(MAX_CONTRASENA, `Máximo ${MAX_CONTRASENA} caracteres`)
  .refine((v) => /\p{L}/u.test(v), "Debe llevar al menos una letra")
  .refine((v) => /\d/.test(v), "Debe llevar al menos un número")
  .refine((v) => v.trim() === v, "No puede empezar ni terminar con espacios");

const coinciden = (d: { nueva: string; confirmar: string }) => d.nueva === d.confirmar;
const noCoinciden = { message: "Las contraseñas no coinciden", path: ["confirmar"] };

const nombre = z
  .string({ error: "Escribe el nombre" })
  .trim()
  .min(2, "Escribe el nombre")
  .max(60, "Máximo 60 caracteres");

/** Teléfono opcional: 8 números (queda "5412-8890"). */
const telefono = z
  .string()
  .trim()
  .transform((v) => v.replace(/\D/g, ""))
  .refine((v) => v === "" || v.length === 8, "El teléfono lleva 8 números")
  .transform((v) => (v ? `${v.slice(0, 4)}-${v.slice(4)}` : undefined))
  .optional();

/** Usuario para entrar: minúsculas, números y punto (3 a 20). */
export const usuarioSchema = z
  .string({ error: "Escribe el usuario" })
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9.]{3,20}$/, "De 3 a 20: solo letras sin tilde, números y punto");

/** Oscar crea un empleado. */
export const crearEmpleadoSchema = z
  .object({
    nombre,
    usuario: usuarioSchema,
    telefono,
    nueva: contrasenaSchema,
    confirmar: z.string(),
  })
  .refine(coinciden, noCoinciden);
export type CrearEmpleadoInput = z.infer<typeof crearEmpleadoSchema>;

/** Oscar edita nombre y teléfono del empleado. */
export const editarEmpleadoSchema = z.object({ nombre, telefono });
export type EditarEmpleadoInput = z.infer<typeof editarEmpleadoSchema>;

/** Oscar asigna una contraseña nueva (sin pedir la actual: el empleado la olvidó). */
export const asignarContrasenaSchema = z
  .object({ nueva: contrasenaSchema, confirmar: z.string() })
  .refine(coinciden, noCoinciden);

/** Paola u Oscar editan su perfil. */
export const perfilSchema = z.object({
  nombre,
  correo: z.email("Escribe un correo válido").max(120).toLowerCase(),
  telefono,
});
export type PerfilInput = z.infer<typeof perfilSchema>;

/** Cambiar mi contraseña estando dentro: pide la actual. */
export const cambiarContrasenaSchema = z
  .object({
    actual: z.string().min(1, "Escribe tu contraseña actual").max(72),
    nueva: contrasenaSchema,
    confirmar: z.string(),
  })
  .refine(coinciden, noCoinciden);

/** Crear nueva contraseña desde el enlace del correo. */
export const restablecerSchema = z
  .object({
    token: z.string().regex(/^[A-Za-z0-9_-]{40,60}$/, "El enlace no es válido"),
    nueva: contrasenaSchema,
    confirmar: z.string(),
  })
  .refine(coinciden, noCoinciden);

export const activoSchema = z.object({ activo: z.boolean() });
