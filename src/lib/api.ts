import "server-only";
import * as backend from "@/lib/datos/backend/api";
import { conectar } from "@/lib/datos/fuente";
import * as mock from "@/lib/datos/mock/api";

/**
 * Ventas, productos e inventario, proveedores, compras, pedidos, devoluciones, pendientes, catálogo de trámites, entradas y trabajos en proceso.
 *
 * Es lo ÚNICO que usan las pantallas y las rutas /api. Según `USE_MOCKS`, cada función va a los
 * datos de prueba (`datos/mock/api.ts`) o al backend (`datos/backend/api.ts`): ver `datos/fuente.ts`.
 */
const funcion = conectar(mock, backend);

export const abrirPaqueteProducto = funcion("abrirPaqueteProducto");
export const administrarSubcategoria = funcion("administrarSubcategoria");
export const agregarCargo = funcion("agregarCargo");
export const agregarNotaProceso = funcion("agregarNotaProceso");
export const buscarVentaParaDevolucion = funcion("buscarVentaParaDevolucion");
export const cambiarActivoProducto = funcion("cambiarActivoProducto");
export const cambiarActivoProveedor = funcion("cambiarActivoProveedor");
export const cambiarActivoTramite = funcion("cambiarActivoTramite");
export const cambiarEstadoProceso = funcion("cambiarEstadoProceso");
export const cambiarPrecioProducto = funcion("cambiarPrecioProducto");
export const cancelarPrecioProgramado = funcion("cancelarPrecioProgramado");
export const cerrarPedido = funcion("cerrarPedido");
export const convertirEntrada = funcion("convertirEntrada");
export const crearCuenta = funcion("crearCuenta");
export const crearEntradaServicio = funcion("crearEntradaServicio");
export const crearEntradaTramite = funcion("crearEntradaTramite");
export const crearModuloTramite = funcion("crearModuloTramite");
export const crearPedido = funcion("crearPedido");
export const crearProducto = funcion("crearProducto");
export const crearProveedor = funcion("crearProveedor");
export const crearTramite = funcion("crearTramite");
export const definirCobro = funcion("definirCobro");
export const descartarEntrada = funcion("descartarEntrada");
export const editarCargo = funcion("editarCargo");
export const editarCuenta = funcion("editarCuenta");
export const editarPedido = funcion("editarPedido");
export const editarProducto = funcion("editarProducto");
export const editarProveedor = funcion("editarProveedor");
export const editarTramite = funcion("editarTramite");
export const eliminarCuenta = funcion("eliminarCuenta");
export const eliminarModuloTramite = funcion("eliminarModuloTramite");
export const marcarEntradaLeida = funcion("marcarEntradaLeida");
export const marcarEntregado = funcion("marcarEntregado");
export const moverModuloTramite = funcion("moverModuloTramite");
export const obtenerArchivo = funcion("obtenerArchivo");
export const subirArchivosProceso = funcion("subirArchivosProceso");
export const quitarArchivoProceso = funcion("quitarArchivoProceso");
export const guardarTarjetaSat = funcion("guardarTarjetaSat");
export const borrarTarjetaSat = funcion("borrarTarjetaSat");
export const obtenerContadores = funcion("obtenerContadores");
export const obtenerCuenta = funcion("obtenerCuenta");
export const obtenerCuentas = funcion("obtenerCuentas");
export const obtenerDetalleProveedor = funcion("obtenerDetalleProveedor");
export const obtenerDevoluciones = funcion("obtenerDevoluciones");
export const obtenerEntradas = funcion("obtenerEntradas");
export const obtenerHistorial = funcion("obtenerHistorial");
export const obtenerHistorialProducto = funcion("obtenerHistorialProducto");
export const obtenerImagen = funcion("obtenerImagen");
export const obtenerModulosTramite = funcion("obtenerModulosTramite");
export const obtenerPedido = funcion("obtenerPedido");
export const obtenerPedidos = funcion("obtenerPedidos");
export const obtenerPendientesAnteriores = funcion("obtenerPendientesAnteriores");
export const obtenerProcesos = funcion("obtenerProcesos");
export const obtenerProductosAdmin = funcion("obtenerProductosAdmin");
export const obtenerProductosPorProveedor = funcion("obtenerProductosPorProveedor");
export const obtenerProveedores = funcion("obtenerProveedores");
export const obtenerProveedoresAdmin = funcion("obtenerProveedoresAdmin");
export const obtenerResumenEmpleado = funcion("obtenerResumenEmpleado");
export const obtenerResumenPendientes = funcion("obtenerResumenPendientes");
export const obtenerServicios = funcion("obtenerServicios");
export const obtenerSubcategorias = funcion("obtenerSubcategorias");
export const obtenerTodosParaVenta = funcion("obtenerTodosParaVenta");
export const obtenerTramites = funcion("obtenerTramites");
export const obtenerTramitesAdmin = funcion("obtenerTramitesAdmin");
export const pagarCargos = funcion("pagarCargos");
export const recibirPedido = funcion("recibirPedido");
export const registrarAbono = funcion("registrarAbono");
export const registrarCompra = funcion("registrarCompra");
export const registrarDevolucion = funcion("registrarDevolucion");
export const registrarMermaAdmin = funcion("registrarMermaAdmin");
export const registrarVenta = funcion("registrarVenta");
export const renombrarModuloTramite = funcion("renombrarModuloTramite");
export const resolverReclamo = funcion("resolverReclamo");
export const revisarVale = funcion("revisarVale");
export const sugerirCodigo = funcion("sugerirCodigo");
export const vaciarHistorial = funcion("vaciarHistorial");
