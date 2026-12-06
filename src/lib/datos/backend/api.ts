import "server-only";
import type { Contrato } from "@/lib/datos/fuente";
import type * as Mock from "@/lib/datos/mock/api";
import { noConectado } from "./no-conectado";

// Ya conectados: productos, inventario, subcategorías, fotos y proveedores (PR 3 del backend).
export {
  abrirPaqueteProducto,
  administrarSubcategoria,
  cambiarActivoProducto,
  cambiarActivoProveedor,
  cambiarPrecioProducto,
  cancelarPrecioProgramado,
  crearProducto,
  crearProveedor,
  editarProducto,
  editarProveedor,
  obtenerDetalleProveedor,
  obtenerHistorialProducto,
  obtenerImagen,
  obtenerProductosAdmin,
  obtenerProductosPorProveedor,
  obtenerProveedores,
  obtenerProveedoresAdmin,
  obtenerSubcategorias,
  obtenerTodosParaVenta,
  registrarMermaAdmin,
  sugerirCodigo,
} from "./productos";

// Ventas (PR 4 del backend).
export { registrarVenta, revisarVale } from "./ventas";

// Compras, reclamos y pedidos (PR 5 del backend).
export {
  cerrarPedido,
  crearPedido,
  editarPedido,
  obtenerPedido,
  obtenerPedidos,
  obtenerPendientesAnteriores,
  recibirPedido,
  registrarCompra,
  resolverReclamo,
} from "./compras";

// Devoluciones (PR 6 del backend).
export {
  buscarVentaParaDevolucion,
  obtenerDevoluciones,
  registrarDevolucion,
} from "./devoluciones";

// Pendientes / fiado (PR 7 del backend).
export {
  agregarCargo,
  crearCuenta,
  editarCargo,
  editarCuenta,
  eliminarCuenta,
  obtenerCuenta,
  obtenerCuentas,
  obtenerResumenPendientes,
  pagarCargos,
  registrarAbono,
} from "./pendientes";

// Catálogos de trámites y servicios (PR 8 del backend).
export {
  cambiarActivoTramite,
  crearModuloTramite,
  crearTramite,
  editarTramite,
  eliminarModuloTramite,
  moverModuloTramite,
  obtenerModulosTramite,
  obtenerServicios,
  obtenerTramites,
  obtenerTramitesAdmin,
  renombrarModuloTramite,
} from "./catalogos";

// Entradas y procesos (PR 9 del backend).
export {
  agregarNotaProceso,
  borrarTarjetaSat,
  cambiarEstadoProceso,
  convertirEntrada,
  crearEntradaServicio,
  crearEntradaTramite,
  definirCobro,
  descartarEntrada,
  editarNotaProceso,
  guardarTarjetaSat,
  marcarEntradaLeida,
  marcarEntregado,
  obtenerArchivo,
  obtenerEntradas,
  obtenerHistorial,
  obtenerProcesos,
  quitarArchivoProceso,
  subirArchivosProceso,
  vaciarHistorial,
} from "./procesos";

/**
 * Ventas, productos e inventario, proveedores, compras, pedidos, devoluciones, pendientes, catálogo de trámites, entradas y trabajos en proceso, contra el backend.
 *
 * TODO(backend): cada función que falta se reemplaza por su llamada real con `llamarBackend`
 * (./cliente.ts) cuando el backend tenga ese módulo. Mientras, responden 503 "todavía no está conectada".
 */
export const obtenerContadores: Contrato<typeof Mock.obtenerContadores> =
  noConectado("obtenerContadores");
export const obtenerResumenEmpleado: Contrato<typeof Mock.obtenerResumenEmpleado> =
  noConectado("obtenerResumenEmpleado");
