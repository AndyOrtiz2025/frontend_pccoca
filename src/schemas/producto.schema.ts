import { z } from "zod";

const dinero = (campo: string) =>
  z
    .number({ error: `${campo}: escribe un número` })
    .nonnegative(`${campo} no puede ser negativo`)
    .max(100_000, `${campo} es demasiado alto`)
    .refine(
      (n) =>
        Number.isInteger(Math.round(n * 100)) && Math.abs(n * 100 - Math.round(n * 100)) < 1e-6,
      {
        message: `${campo}: máximo 2 decimales`,
      },
    );

/** Tope de cualquier cantidad de stock: más que esto es un error de dedo. */
export const MAX_CANTIDAD = 100_000;
/** Tope de unidades por paquete (un rollo de 305 m, una resma de 500 hojas…). */
export const MAX_POR_PAQUETE = 10_000;

const entero = (campo: string) =>
  z
    .number({ error: `${campo}: escribe un número` })
    .int(`${campo} debe ser entero`)
    .nonnegative(`${campo} no puede ser negativo`)
    .max(MAX_CANTIDAD, `${campo}: máximo ${MAX_CANTIDAD.toLocaleString("en-US")}`);

/** "Caja", "Metro", "Yarda"…: solo letras, de 2 a 20. */
const nombreMedida = (vacio: string) =>
  z
    .string()
    .trim()
    .min(2, vacio)
    .max(20, "Máximo 20 letras")
    .regex(/^[\p{L} ]+$/u, "Solo letras");

/** Código interno: LIB-0034, TEC-0012, VAR-0003. */
export const CODIGO_REGEX = /^(LIB|TEC|VAR)-\d{4}$/;
/** Código de barras: el interno o un EAN/UPC del fabricante (letras, números y guion). */
export const CODIGO_BARRAS_REGEX = /^[A-Za-z0-9-]{4,32}$/;

/**
 * Formulario "Nuevo / Editar producto" (pantalla 16).
 * Reglas: el costo es obligatorio (o el de la caja, si viene en caja); mayoreo solo en Librería
 * y Varios, y más barato que el precio normal; consumo interno nunca en Productos Varios; el
 * prefijo del código coincide con la categoría.
 */
export const productoSchema = z
  .object({
    nombre: z.string().trim().min(2, "Escribe el nombre").max(120),
    codigo: z
      .string()
      .trim()
      .toUpperCase()
      .regex(CODIGO_REGEX, "Formato: LIB-0001, TEC-0001 o VAR-0001"),
    codigoBarras: z
      .string()
      .trim()
      .regex(CODIGO_BARRAS_REGEX, "Solo letras, números y guion (4 a 32 caracteres)")
      .optional(),
    categoria: z.enum(["libreria", "tecnologia", "varios"]),
    subcategoria: z.string().trim().max(60).optional(),
    descripcion: z.string().trim().max(500).optional(),
    precio: dinero("El precio").refine((n) => n > 0, "El precio debe ser mayor a 0"),
    costo: dinero("El costo").optional(),
    mayoreo: z
      .object({
        desde: z
          .number()
          .int()
          .min(2, "El mayoreo aplica desde 2 unidades o más")
          .max(MAX_POR_PAQUETE, "Revisa desde cuántas aplica el mayoreo"),
        precio: dinero("El precio de mayoreo"),
      })
      .optional(),
    /** Cómo se llama lo que se vende suelto ("Metro", "Yarda"…). Vacío o "Unidad": unidad. */
    nombreUnidad: nombreMedida("Escribe cómo se llama la unidad").optional(),
    aplicaConsumoInterno: z.boolean(),
    fraccionable: z
      .object({
        unidadesPorPaquete: z
          .number()
          .int()
          .min(2, "Un paquete debe traer al menos 2 unidades")
          .max(MAX_POR_PAQUETE, `Máximo ${MAX_POR_PAQUETE.toLocaleString("en-US")} por paquete`),
        /** "Caja", "Bolsa", "Resma"… o el que escriba Paola en "Otro". */
        nombrePaquete: nombreMedida("Escribe cómo se llama el paquete").optional(),
        /** No: la caja solo se guarda en bodega y se abre para vender por unidad. */
        vendeCaja: z.boolean().default(true),
        /** Solo si se vende la caja completa. */
        precioPaquete: dinero("El precio por paquete").optional(),
        mayoreoPaquete: z
          .object({
            desde: z
              .number()
              .int()
              .min(2, "El mayoreo aplica desde 2 o más")
              .max(MAX_POR_PAQUETE, "Revisa desde cuántas aplica el mayoreo"),
            precio: dinero("El precio de mayoreo"),
          })
          .optional(),
        costoPaquete: dinero("El costo por paquete").optional(),
        codigoBarrasPaquete: z
          .string()
          .trim()
          .regex(CODIGO_BARRAS_REGEX, "Solo letras, números y guion (4 a 32 caracteres)")
          .optional(),
      })
      .optional(),
    /** Unidades (simple) o paquetes cerrados (fraccionable). Solo se usa al crear. */
    stockInicial: entero("El stock inicial"),
    /** Fraccionable: unidades sueltas de un paquete ya abierto. Solo al crear. */
    sueltasIniciales: entero("Las unidades sueltas").optional(),
    /**
     * Semáforo, en unidades: bajo (rojo) con `bajo` o menos; medio (naranja) con `medio` o menos.
     * Si no viene, se usan los sugeridos (bajo 7, medio 20), igual que en el formulario.
     */
    alerta: z
      .object({
        bajo: entero("El stock bajo"),
        medio: entero("El stock medio").min(1, "El stock medio debe ser al menos 1"),
      })
      .default({ bajo: 7, medio: 20 }),
    proveedorId: z.string().max(60).optional(),
  })
  .superRefine((p, ctx) => {
    // El costo es obligatorio: sin costo el producto cuenta como Q 0, el tope del vale de
    // descuento no lo protege y la ganancia de los reportes sale inflada.
    if (!p.fraccionable && p.costo === undefined) {
      ctx.addIssue({ code: "custom", path: ["costo"], message: "Escribe el costo" });
    }
    if (p.fraccionable && p.fraccionable.costoPaquete === undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["fraccionable", "costoPaquete"],
        message: "Escribe el costo por paquete",
      });
    }
    if (p.alerta.medio <= p.alerta.bajo) {
      ctx.addIssue({
        code: "custom",
        path: ["alerta", "medio"],
        message: "El stock medio debe ser mayor que el stock bajo",
      });
    }
    const prefijo = { libreria: "LIB", tecnologia: "TEC", varios: "VAR" }[p.categoria];
    if (!p.codigo.startsWith(prefijo)) {
      ctx.addIssue({
        code: "custom",
        path: ["codigo"],
        message: `En esta categoría el código empieza con ${prefijo}-`,
      });
    }
    if (p.mayoreo && p.categoria === "tecnologia") {
      ctx.addIssue({
        code: "custom",
        path: ["mayoreo"],
        message: "Tecnología tiene precios fijos, sin mayoreo",
      });
    }
    if (p.mayoreo && p.mayoreo.precio >= p.precio) {
      ctx.addIssue({
        code: "custom",
        path: ["mayoreo", "precio"],
        message: "El precio de mayoreo debe ser menor al precio normal",
      });
    }
    if (p.fraccionable?.mayoreoPaquete && p.categoria === "tecnologia") {
      ctx.addIssue({
        code: "custom",
        path: ["fraccionable", "mayoreoPaquete"],
        message: "Tecnología tiene precios fijos, sin mayoreo",
      });
    }
    const fr = p.fraccionable;
    if (fr?.vendeCaja && !(fr.precioPaquete && fr.precioPaquete > 0)) {
      ctx.addIssue({
        code: "custom",
        path: ["fraccionable", "precioPaquete"],
        message: "El precio por paquete debe ser mayor a 0",
      });
    }
    const mp = p.fraccionable?.mayoreoPaquete;
    if (mp && fr?.vendeCaja && mp.precio >= (fr.precioPaquete ?? 0)) {
      ctx.addIssue({
        code: "custom",
        path: ["fraccionable", "mayoreoPaquete", "precio"],
        message: "El mayoreo debe ser menor al precio normal",
      });
    }
    const barrasCaja = p.fraccionable?.codigoBarrasPaquete?.toUpperCase();
    if (barrasCaja && [p.codigo, (p.codigoBarras ?? p.codigo).toUpperCase()].includes(barrasCaja)) {
      ctx.addIssue({
        code: "custom",
        path: ["fraccionable", "codigoBarrasPaquete"],
        message: "El código de la caja debe ser distinto al de la unidad",
      });
    }
    // Lo suelto puede ser de varias cajas abiertas (2 cajas de lápices abiertas: 15 sueltos),
    // se venda o no la caja completa: no hay límite.
    if (p.aplicaConsumoInterno && p.categoria === "varios") {
      ctx.addIssue({
        code: "custom",
        path: ["aplicaConsumoInterno"],
        message: "Productos Varios no aplica a consumo interno",
      });
    }
  });
export type ProductoInput = z.infer<typeof productoSchema>;

/** Registrar merma desde el detalle del producto (sección 11.7): motivo obligatorio. */
export const mermaSchema = z.object({
  productoId: z.string().min(1),
  presentacion: z.enum(["unidad", "paquete"]),
  cantidad: z
    .number()
    .int()
    .positive("La cantidad debe ser mayor a 0")
    .max(MAX_CANTIDAD, "Revisa la cantidad"),
  motivo: z.string().trim().min(3, "Escribe el motivo (ej. dañado, vencido, humedad)").max(200),
});
export type MermaInput = z.infer<typeof mermaSchema>;
