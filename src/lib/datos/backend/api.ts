import "server-only";
import type { Contrato } from "@/lib/datos/fuente";
import type * as Mock from "@/lib/datos/mock/api";
import { noConectado } from "./no-conectado";

/**
 * Ventas, productos e inventario, proveedores, compras, pedidos, devoluciones, pendientes, catálogo de trámites, entradas y trabajos en proceso, contra el backend.
 *
 * TODO(backend): cada función se reemplaza por su llamada real con `llamarBackend` (./cliente.ts)
 * cuando el backend tenga ese módulo. Mientras, responden 503 "todavía no está conectada".
 */
export const abrirPaqueteProducto: Contrato<typeof Mock.abrirPaqueteProducto> =
  noConectado("abrirPaqueteProducto");
export const administrarSubcategoria: Contrato<typeof Mock.administrarSubcategoria> =
  noConectado("administrarSubcategoria");
export const agregarCargo: Contrato<typeof Mock.agregarCargo> = noConectado("agregarCargo");
export const agregarNotaProceso: Contrato<typeof Mock.agregarNotaProceso> =
  noConectado("agregarNotaProceso");
export const buscarVentaParaDevolucion: Contrato<typeof Mock.buscarVentaParaDevolucion> =
  noConectado("buscarVentaParaDevolucion");
export const cambiarActivoProducto: Contrato<typeof Mock.cambiarActivoProducto> =
  noConectado("cambiarActivoProducto");
export const cambiarActivoProveedor: Contrato<typeof Mock.cambiarActivoProveedor> =
  noConectado("cambiarActivoProveedor");
export const cambiarActivoTramite: Contrato<typeof Mock.cambiarActivoTramite> =
  noConectado("cambiarActivoTramite");
export const cambiarEstadoProceso: Contrato<typeof Mock.cambiarEstadoProceso> =
  noConectado("cambiarEstadoProceso");
export const cancelarPrecioProgramado: Contrato<typeof Mock.cancelarPrecioProgramado> = noConectado(
  "cancelarPrecioProgramado",
);
export const cambiarPrecioProducto: Contrato<typeof Mock.cambiarPrecioProducto> =
  noConectado("cambiarPrecioProducto");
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
export const crearProducto: Contrato<typeof Mock.crearProducto> = noConectado("crearProducto");
export const crearProveedor: Contrato<typeof Mock.crearProveedor> = noConectado("crearProveedor");
export const crearTramite: Contrato<typeof Mock.crearTramite> = noConectado("crearTramite");
export const definirCobro: Contrato<typeof Mock.definirCobro> = noConectado("definirCobro");
export const descartarEntrada: Contrato<typeof Mock.descartarEntrada> =
  noConectado("descartarEntrada");
export const editarCargo: Contrato<typeof Mock.editarCargo> = noConectado("editarCargo");
export const editarCuenta: Contrato<typeof Mock.editarCuenta> = noConectado("editarCuenta");
export const editarPedido: Contrato<typeof Mock.editarPedido> = noConectado("editarPedido");
export const editarProducto: Contrato<typeof Mock.editarProducto> = noConectado("editarProducto");
export const editarProveedor: Contrato<typeof Mock.editarProveedor> =
  noConectado("editarProveedor");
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
export const obtenerDetalleProveedor: Contrato<typeof Mock.obtenerDetalleProveedor> =
  noConectado("obtenerDetalleProveedor");
export const obtenerDevoluciones: Contrato<typeof Mock.obtenerDevoluciones> =
  noConectado("obtenerDevoluciones");
export const obtenerEntradas: Contrato<typeof Mock.obtenerEntradas> =
  noConectado("obtenerEntradas");
export const obtenerHistorial: Contrato<typeof Mock.obtenerHistorial> =
  noConectado("obtenerHistorial");
export const obtenerHistorialProducto: Contrato<typeof Mock.obtenerHistorialProducto> = noConectado(
  "obtenerHistorialProducto",
);
export const obtenerImagen: Contrato<typeof Mock.obtenerImagen> = noConectado("obtenerImagen");
export const obtenerModulosTramite: Contrato<typeof Mock.obtenerModulosTramite> =
  noConectado("obtenerModulosTramite");
export const obtenerPedido: Contrato<typeof Mock.obtenerPedido> = noConectado("obtenerPedido");
export const obtenerPedidos: Contrato<typeof Mock.obtenerPedidos> = noConectado("obtenerPedidos");
export const obtenerPendientesAnteriores: Contrato<typeof Mock.obtenerPendientesAnteriores> =
  noConectado("obtenerPendientesAnteriores");
export const obtenerProcesos: Contrato<typeof Mock.obtenerProcesos> =
  noConectado("obtenerProcesos");
export const obtenerProductosAdmin: Contrato<typeof Mock.obtenerProductosAdmin> =
  noConectado("obtenerProductosAdmin");
export const obtenerProductosPorProveedor: Contrato<typeof Mock.obtenerProductosPorProveedor> =
  noConectado("obtenerProductosPorProveedor");
export const obtenerProveedores: Contrato<typeof Mock.obtenerProveedores> =
  noConectado("obtenerProveedores");
export const obtenerProveedoresAdmin: Contrato<typeof Mock.obtenerProveedoresAdmin> =
  noConectado("obtenerProveedoresAdmin");
export const obtenerResumenEmpleado: Contrato<typeof Mock.obtenerResumenEmpleado> =
  noConectado("obtenerResumenEmpleado");
export const obtenerResumenPendientes: Contrato<typeof Mock.obtenerResumenPendientes> = noConectado(
  "obtenerResumenPendientes",
);
export const obtenerServicios: Contrato<typeof Mock.obtenerServicios> =
  noConectado("obtenerServicios");
export const obtenerSubcategorias: Contrato<typeof Mock.obtenerSubcategorias> =
  noConectado("obtenerSubcategorias");
export const obtenerTodosParaVenta: Contrato<typeof Mock.obtenerTodosParaVenta> =
  noConectado("obtenerTodosParaVenta");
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
export const registrarMermaAdmin: Contrato<typeof Mock.registrarMermaAdmin> =
  noConectado("registrarMermaAdmin");
export const registrarVenta: Contrato<typeof Mock.registrarVenta> = noConectado("registrarVenta");
export const renombrarModuloTramite: Contrato<typeof Mock.renombrarModuloTramite> =
  noConectado("renombrarModuloTramite");
export const resolverReclamo: Contrato<typeof Mock.resolverReclamo> =
  noConectado("resolverReclamo");
export const revisarVale: Contrato<typeof Mock.revisarVale> = noConectado("revisarVale");
export const sugerirCodigo: Contrato<typeof Mock.sugerirCodigo> = noConectado("sugerirCodigo");
export const vaciarHistorial: Contrato<typeof Mock.vaciarHistorial> =
  noConectado("vaciarHistorial");
