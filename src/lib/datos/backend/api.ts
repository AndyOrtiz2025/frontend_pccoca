import "server-only";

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

// Números del menú y dashboard del empleado (PR 12 del backend).
export { obtenerContadores, obtenerResumenEmpleado } from "./panel";
