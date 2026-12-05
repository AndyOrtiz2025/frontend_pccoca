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

/**
 * Ventas, productos e inventario, proveedores, compras, pedidos, devoluciones, pendientes, catálogo de trámites, entradas y trabajos en proceso, contra el backend.
 *
 * TODO(backend): cada función que falta se reemplaza por su llamada real con `llamarBackend`
 * (./cliente.ts) cuando el backend tenga ese módulo. Mientras, responden 503 "todavía no está conectada".
 */
export const agregarCargo: Contrato<typeof Mock.agregarCargo> = noConectado("agregarCargo");
export const agregarNotaProceso: Contrato<typeof Mock.agregarNotaProceso> =
  noConectado("agregarNotaProceso");
export const buscarVentaParaDevolucion: Contrato<typeof Mock.buscarVentaParaDevolucion> =
  noConectado("buscarVentaParaDevolucion");
export const cambiarActivoTramite: Contrato<typeof Mock.cambiarActivoTramite> =
  noConectado("cambiarActivoTramite");
export const cambiarEstadoProceso: Contrato<typeof Mock.cambiarEstadoProceso> =
  noConectado("cambiarEstadoProceso");
export const cerrarPedido: Contrato<typeof Mock.cerrarPedido> = noConectado("cerrarPedido");
export const convertirEntrada: Contrato<typeof Mock.convertirEntrada> =
  noConectado("convertirEntrada");
export const crearCuenta: Contrato<typeof Mock.crearCuenta> = noConectado("crearCuenta");
export const crearEntradaServicio: Contrato<typeof Mock.crearEntradaServicio> =
  noConectado("crearEntradaServicio");
export const crearEntradaTramite: Contrato<typeof Mock.crearEntradaTramite> =
  noConectado("crearEntradaTramite");
export const crearModuloTramite: Contrato<typeof Mock.crearModuloTramite> =
  noConectado("crearModuloTramite");
export const crearPedido: Contrato<typeof Mock.crearPedido> = noConectado("crearPedido");
export const crearTramite: Contrato<typeof Mock.crearTramite> = noConectado("crearTramite");
export const definirCobro: Contrato<typeof Mock.definirCobro> = noConectado("definirCobro");
export const descartarEntrada: Contrato<typeof Mock.descartarEntrada> =
  noConectado("descartarEntrada");
export const editarCargo: Contrato<typeof Mock.editarCargo> = noConectado("editarCargo");
export const editarCuenta: Contrato<typeof Mock.editarCuenta> = noConectado("editarCuenta");
export const editarPedido: Contrato<typeof Mock.editarPedido> = noConectado("editarPedido");
export const editarTramite: Contrato<typeof Mock.editarTramite> = noConectado("editarTramite");
export const eliminarCuenta: Contrato<typeof Mock.eliminarCuenta> = noConectado("eliminarCuenta");
export const eliminarModuloTramite: Contrato<typeof Mock.eliminarModuloTramite> =
  noConectado("eliminarModuloTramite");
export const marcarEntradaLeida: Contrato<typeof Mock.marcarEntradaLeida> =
  noConectado("marcarEntradaLeida");
export const marcarEntregado: Contrato<typeof Mock.marcarEntregado> =
  noConectado("marcarEntregado");
export const moverModuloTramite: Contrato<typeof Mock.moverModuloTramite> =
  noConectado("moverModuloTramite");
export const subirArchivosProceso: Contrato<typeof Mock.subirArchivosProceso> =
  noConectado("subirArchivosProceso");
export const quitarArchivoProceso: Contrato<typeof Mock.quitarArchivoProceso> =
  noConectado("quitarArchivoProceso");
export const guardarTarjetaSat: Contrato<typeof Mock.guardarTarjetaSat> =
  noConectado("guardarTarjetaSat");
export const borrarTarjetaSat: Contrato<typeof Mock.borrarTarjetaSat> =
  noConectado("borrarTarjetaSat");
export const obtenerArchivo: Contrato<typeof Mock.obtenerArchivo> = noConectado("obtenerArchivo");
export const obtenerContadores: Contrato<typeof Mock.obtenerContadores> =
  noConectado("obtenerContadores");
export const obtenerCuenta: Contrato<typeof Mock.obtenerCuenta> = noConectado("obtenerCuenta");
export const obtenerCuentas: Contrato<typeof Mock.obtenerCuentas> = noConectado("obtenerCuentas");
export const obtenerDevoluciones: Contrato<typeof Mock.obtenerDevoluciones> =
  noConectado("obtenerDevoluciones");
export const obtenerEntradas: Contrato<typeof Mock.obtenerEntradas> =
  noConectado("obtenerEntradas");
export const obtenerHistorial: Contrato<typeof Mock.obtenerHistorial> =
  noConectado("obtenerHistorial");
export const obtenerModulosTramite: Contrato<typeof Mock.obtenerModulosTramite> =
  noConectado("obtenerModulosTramite");
export const obtenerPedido: Contrato<typeof Mock.obtenerPedido> = noConectado("obtenerPedido");
export const obtenerPedidos: Contrato<typeof Mock.obtenerPedidos> = noConectado("obtenerPedidos");
export const obtenerPendientesAnteriores: Contrato<typeof Mock.obtenerPendientesAnteriores> =
  noConectado("obtenerPendientesAnteriores");
export const obtenerProcesos: Contrato<typeof Mock.obtenerProcesos> =
  noConectado("obtenerProcesos");
export const obtenerResumenEmpleado: Contrato<typeof Mock.obtenerResumenEmpleado> =
  noConectado("obtenerResumenEmpleado");
export const obtenerResumenPendientes: Contrato<typeof Mock.obtenerResumenPendientes> = noConectado(
  "obtenerResumenPendientes",
);
export const obtenerServicios: Contrato<typeof Mock.obtenerServicios> =
  noConectado("obtenerServicios");
export const obtenerTramites: Contrato<typeof Mock.obtenerTramites> =
  noConectado("obtenerTramites");
export const obtenerTramitesAdmin: Contrato<typeof Mock.obtenerTramitesAdmin> =
  noConectado("obtenerTramitesAdmin");
export const pagarCargos: Contrato<typeof Mock.pagarCargos> = noConectado("pagarCargos");
export const recibirPedido: Contrato<typeof Mock.recibirPedido> = noConectado("recibirPedido");
export const registrarAbono: Contrato<typeof Mock.registrarAbono> = noConectado("registrarAbono");
export const registrarCompra: Contrato<typeof Mock.registrarCompra> =
  noConectado("registrarCompra");
export const registrarDevolucion: Contrato<typeof Mock.registrarDevolucion> =
  noConectado("registrarDevolucion");
export const registrarVenta: Contrato<typeof Mock.registrarVenta> = noConectado("registrarVenta");
export const renombrarModuloTramite: Contrato<typeof Mock.renombrarModuloTramite> =
  noConectado("renombrarModuloTramite");
export const resolverReclamo: Contrato<typeof Mock.resolverReclamo> =
  noConectado("resolverReclamo");
export const revisarVale: Contrato<typeof Mock.revisarVale> = noConectado("revisarVale");
export const vaciarHistorial: Contrato<typeof Mock.vaciarHistorial> =
  noConectado("vaciarHistorial");
