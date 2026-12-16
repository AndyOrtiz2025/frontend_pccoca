import "server-only";
import type { Contrato } from "@/lib/datos/fuente";
import type * as Mock from "@/lib/datos/mock/api";
import { ProductoParecidoError } from "@/lib/errores";
import type { ProductoInput } from "@/schemas/producto.schema";
import type { EventoHistorial } from "@/types/inventario";
import type { Producto, ProductoParecido, ProductoVenta, Subcategoria } from "@/types/producto";
import type {
  DetalleProveedor,
  ProductoDeProveedor,
  Proveedor,
  ResumenProveedor,
} from "@/types/proveedor";
import { ErrorBackend, llamarBackend, llamarBackendArchivo } from "./cliente";

/**
 * Productos, inventario, subcategorías, fotos y proveedores contra el backend (PR 3 del backend).
 *
 * El rol y el usuario que reciben las funciones se ignoran: el backend sabe quién es por el token
 * (y responde 403/404 si no le toca).
 */

const producto = (id: string) => `/productos/${encodeURIComponent(id)}`;
const proveedor = (id: string) => `/proveedores/${encodeURIComponent(id)}`;

// ─── Catálogo y productos ───

export const obtenerTodosParaVenta: Contrato<typeof Mock.obtenerTodosParaVenta> = () =>
  llamarBackend<ProductoVenta[]>("/productos/venta");

export const obtenerProductosAdmin: Contrato<typeof Mock.obtenerProductosAdmin> = (
  _rol,
  categoria,
) => llamarBackend<Producto[]>("/productos", { consulta: { categoria } });

export const sugerirCodigo: Contrato<typeof Mock.sugerirCodigo> = async (_rol, categoria) =>
  (
    await llamarBackend<{ codigo: string }>("/productos/sugerir-codigo", {
      consulta: { categoria },
    })
  ).codigo;

/** Formulario multipart como lo espera el backend: `datos` (JSON), `foto` y `quitarFoto`. */
function formulario(datos: ProductoInput, foto?: Uint8Array | null): FormData {
  const form = new FormData();
  form.append("datos", new Blob([JSON.stringify(datos)], { type: "application/json" }));
  if (foto) form.append("foto", new Blob([foto as BlobPart]), "foto");
  else if (foto === null) form.append("quitarFoto", "1");
  return form;
}

/** El 409 de nombres parecidos trae la lista: se convierte en el mismo error que en los datos de prueba. */
function comoParecido(e: unknown): unknown {
  if (e instanceof ErrorBackend && e.codigo === "NOMBRE_PARECIDO") {
    const parecidos = e.datos?.parecidos;
    if (Array.isArray(parecidos)) return new ProductoParecidoError(parecidos as ProductoParecido[]);
  }
  return e;
}

export const crearProducto: Contrato<typeof Mock.crearProducto> = async (
  _rol,
  datos,
  foto,
  confirmado = false,
) => {
  try {
    return await llamarBackend<Producto>("/productos", {
      metodo: "POST",
      cuerpo: formulario(datos, foto),
      consulta: { confirmado: confirmado ? 1 : undefined },
    });
  } catch (e) {
    throw comoParecido(e);
  }
};

export const editarProducto: Contrato<typeof Mock.editarProducto> = async (
  _rol,
  id,
  datos,
  foto,
  confirmado = false,
) => {
  try {
    return await llamarBackend<Producto>(producto(id), {
      metodo: "PATCH",
      cuerpo: formulario(datos, foto),
      consulta: { confirmado: confirmado ? 1 : undefined },
    });
  } catch (e) {
    throw comoParecido(e);
  }
};

export const cambiarActivoProducto: Contrato<typeof Mock.cambiarActivoProducto> = (
  _rol,
  id,
  activo,
) => llamarBackend<Producto>(`${producto(id)}/activo`, { metodo: "POST", cuerpo: { activo } });

export const abrirPaqueteProducto: Contrato<typeof Mock.abrirPaqueteProducto> = (
  productoId,
  _usuario,
  cantidad = 1,
) =>
  llamarBackend<ProductoVenta>(`${producto(productoId)}/abrir-paquete`, {
    metodo: "POST",
    cuerpo: { cantidad },
  });

export const registrarMermaAdmin: Contrato<typeof Mock.registrarMermaAdmin> = (_rol, datos) =>
  llamarBackend<Producto>(`${producto(datos.productoId)}/merma`, {
    metodo: "POST",
    cuerpo: { presentacion: datos.presentacion, cantidad: datos.cantidad, motivo: datos.motivo },
  });

export const cambiarPrecioProducto: Contrato<typeof Mock.cambiarPrecioProducto> = (
  _rol,
  id,
  datos,
) =>
  llamarBackend<{ producto: Producto; programado: boolean }>(`${producto(id)}/precio`, {
    metodo: "POST",
    cuerpo: datos,
  });

export const cancelarPrecioProgramado: Contrato<typeof Mock.cancelarPrecioProgramado> = (
  _rol,
  id,
) => llamarBackend<Producto>(`${producto(id)}/precio`, { metodo: "DELETE" });

export const obtenerHistorialProducto: Contrato<typeof Mock.obtenerHistorialProducto> = (
  _rol,
  id,
) => llamarBackend<EventoHistorial[]>(`${producto(id)}/historial`);

export const obtenerImagen: Contrato<typeof Mock.obtenerImagen> = async (id) => {
  const { tipo, datos } = await llamarBackendArchivo(`/imagenes/${encodeURIComponent(id)}`);
  return { tipo: tipo as "image/jpeg" | "image/png" | "image/webp", datos };
};

// ─── Subcategorías ───

export const obtenerSubcategorias: Contrato<typeof Mock.obtenerSubcategorias> = (_rol, categoria) =>
  llamarBackend<Subcategoria[]>("/subcategorias", { consulta: { categoria } });

export const administrarSubcategoria: Contrato<typeof Mock.administrarSubcategoria> = (
  _rol,
  datos,
) =>
  llamarBackend<{ productosMovidos: number }>("/subcategorias", { metodo: "POST", cuerpo: datos });

// ─── Proveedores ───

export const obtenerProveedores: Contrato<typeof Mock.obtenerProveedores> = () =>
  llamarBackend<Proveedor[]>("/proveedores");

export const obtenerProveedoresAdmin: Contrato<typeof Mock.obtenerProveedoresAdmin> = () =>
  llamarBackend<ResumenProveedor[]>("/proveedores/resumen");

/** null si no existe (como en los datos de prueba). */
export const obtenerDetalleProveedor: Contrato<typeof Mock.obtenerDetalleProveedor> = async (
  _rol,
  id,
) => {
  try {
    return await llamarBackend<DetalleProveedor>(proveedor(id));
  } catch (e) {
    if (e instanceof ErrorBackend && e.status === 404) return null;
    throw e;
  }
};

export const obtenerProductosPorProveedor: Contrato<
  typeof Mock.obtenerProductosPorProveedor
> = () => llamarBackend<Record<string, ProductoDeProveedor[]>>("/proveedores/productos");

export const crearProveedor: Contrato<typeof Mock.crearProveedor> = (_rol, datos) =>
  llamarBackend<Proveedor>("/proveedores", { metodo: "POST", cuerpo: datos });

export const editarProveedor: Contrato<typeof Mock.editarProveedor> = (_rol, id, datos) =>
  llamarBackend<Proveedor>(proveedor(id), { metodo: "PATCH", cuerpo: datos });

export const cambiarActivoProveedor: Contrato<typeof Mock.cambiarActivoProveedor> = async (
  _rol,
  id,
  activo,
) => {
  await llamarBackend(`${proveedor(id)}/activo`, { metodo: "POST", cuerpo: { activo } });
};
