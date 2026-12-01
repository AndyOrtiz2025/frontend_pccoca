import "server-only";
import {
  obtenerDetalleProveedor,
  obtenerPendientesAnteriores,
  obtenerProductosAdmin,
  obtenerProductosPorProveedor,
  obtenerProveedores,
  obtenerProveedoresAdmin,
  obtenerSubcategorias,
  sugerirCodigo,
} from "@/lib/api";
import { CATEGORIAS_DE } from "@/lib/reglas/reportes";
import type { Categoria } from "@/types/producto";
import type { PendienteAnterior } from "@/types/pedido";
import type { Dueno } from "@/types/reporte";

/**
 * Datos que usan las pantallas de Paola y de Oscar (cada uno con sus categorías):
 * productos, proveedores y pedidos. Así las páginas de los dos son la misma.
 */

/** Dónde vive cada pantalla según quién entra. */
export const RUTAS: Record<Dueno, { pedidos: string; proveedores: string }> = {
  paola: { pedidos: "/paola/pedidos", proveedores: "/paola/proveedores" },
  oscar: { pedidos: "/oscar/tecnologia/pedidos", proveedores: "/oscar/tecnologia/proveedores" },
};

/** Todos los productos que administra (Paola: Librería y Varios; Oscar: Tecnología). */
export async function productosDe(dueno: Dueno) {
  const listas = await Promise.all(
    CATEGORIAS_DE[dueno].map((c) => obtenerProductosAdmin(dueno, c)),
  );
  return listas.flat();
}

/** Pantalla de productos de una categoría. */
export async function datosProductos(dueno: Dueno, categoria: Categoria) {
  const [productos, proveedores, codigoSugerido, subcategorias] = await Promise.all([
    obtenerProductosAdmin(dueno, categoria),
    obtenerProveedores(),
    sugerirCodigo(dueno, categoria),
    obtenerSubcategorias(dueno, categoria),
  ]);
  return { productos, categoria, proveedores, codigoSugerido, subcategorias };
}

/** Proveedores que le surten algo de sus categorías. */
const surteA = (dueno: Dueno) => (p: { surte: Categoria[] }) =>
  p.surte.some((c) => CATEGORIAS_DE[dueno].includes(c));

export async function datosProveedores(dueno: Dueno) {
  const [todos, productos] = await Promise.all([
    obtenerProveedoresAdmin(dueno),
    productosDe(dueno),
  ]);
  return {
    proveedores: todos.filter(surteA(dueno)),
    productos,
    base: RUTAS[dueno].proveedores,
    categorias: CATEGORIAS_DE[dueno],
  };
}

export async function datosDetalleProveedor(dueno: Dueno, id: string) {
  const [detalle, productos] = await Promise.all([
    obtenerDetalleProveedor(dueno, id),
    productosDe(dueno),
  ]);
  if (!detalle) return null;
  return {
    detalle,
    productos,
    base: RUTAS[dueno].proveedores,
    categorias: CATEGORIAS_DE[dueno],
    basePedidos: RUTAS[dueno].pedidos,
  };
}

/** Productos, proveedores que le surten y lo que falta de pedidos anteriores. */
export async function datosFormularioPedido(dueno: Dueno) {
  const [productos, todos, comprado] = await Promise.all([
    productosDe(dueno),
    obtenerProveedores(),
    obtenerProductosPorProveedor(dueno),
  ]);
  const proveedores = todos.filter(surteA(dueno));
  const pendientes: Record<string, PendienteAnterior[]> = {};
  for (const p of proveedores) {
    pendientes[p.id] = await obtenerPendientesAnteriores(dueno, p.id);
  }
  return {
    productos,
    proveedores,
    pendientes,
    comprado,
    categorias: CATEGORIAS_DE[dueno],
    base: RUTAS[dueno].pedidos,
  };
}

/** Lo que necesita "Crear producto" al revisar un paquete con algo que no teníamos. */
export async function datosCrearProducto(dueno: Dueno) {
  const categorias = CATEGORIAS_DE[dueno];
  const [proveedores, subs, codigos] = await Promise.all([
    obtenerProveedores(),
    Promise.all(categorias.map((c) => obtenerSubcategorias(dueno, c))),
    Promise.all(categorias.map((c) => sugerirCodigo(dueno, c))),
  ]);
  return {
    categorias,
    proveedores,
    subcategorias: Object.fromEntries(
      categorias.map((c, i) => [c, subs[i]!.map((s) => s.nombre)]),
    ) as Record<string, string[]>,
    codigos: Object.fromEntries(categorias.map((c, i) => [c, codigos[i]!])) as Record<
      string,
      string
    >,
  };
}
