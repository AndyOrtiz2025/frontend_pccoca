import "server-only";
import { MAX_BYTES_FOTO, type ArchivoEntrante } from "@/lib/archivos";
import { ProductoParecidoError, ReglaNegocioError, SinPermisoError } from "@/lib/errores";
import type { Rol } from "@/lib/auth/roles";
import {
  detectarTipo,
  MAX_ARCHIVOS,
  MAX_BYTES_ARCHIVO,
  nombreSeguro,
  prepararArchivos,
} from "@/lib/archivos";
import { formatQ } from "@/lib/format";
import { almacen } from "@/lib/mocks/store";
import { centavos } from "@/lib/reglas/dinero";
import { calcularCarrito, generarComprobante, validarLinea } from "@/lib/reglas/carrito";
import { calcularPrecio } from "@/lib/reglas/precios";
import {
  cobroConPago,
  cobroDeServicio,
  precioFijo,
  puedeCambiarEstado,
  porCobrar,
} from "@/lib/reglas/procesos";
import { resumenVentasDelDia } from "@/lib/reglas/resumen";
import { resumenDevolucionesHoy } from "@/lib/reglas/devoluciones";
import {
  abrirPaquete,
  aVistaEmpleado,
  descontarStock,
  StockInsuficienteError,
} from "@/lib/reglas/inventario";
import { concordar, nombrePaquete, pluralPaquete } from "@/lib/presentacion";
import {
  aplicarEdicion,
  crearDesdeFormulario,
  describirStock,
  productosParecidos,
  siguienteCodigo,
} from "@/lib/reglas/productos";
import {
  cambiarPrecio,
  estadoPedido,
  faltan,
  pedidoAbierto,
  productosDeProveedor,
  siguienteNumeroPedido,
} from "@/lib/reglas/pedidos";
import type { NuevoPrecioInput, PedidoInput, RecibirPedidoInput } from "@/schemas/pedido.schema";
import type {
  DetallePedido,
  EstadoPedido,
  LineaPedido,
  LineaPedidoDetallada,
  Pedido,
  PendienteAnterior,
  ResultadoRecepcion,
  ResumenPedido,
} from "@/types/pedido";
import type { DevolucionInput } from "@/schemas/devolucion.schema";
import type { TarjetaSatInput } from "@/schemas/proceso.schema";
import type { CargoInput, CuentaInput, EditarCargoInput } from "@/schemas/pendiente.schema";
import type { TramiteInput } from "@/schemas/tramite.schema";
import { idModulo, mismoPrecio, precioDesdeFormulario } from "@/lib/reglas/tramites";
import type {
  Devolucion,
  LineaDevuelta,
  ResultadoDevolucion,
  VentaParaDevolucion,
} from "@/types/devolucion";
import {
  cuadreCambio,
  diasEntre,
  formatoNumeroDevolucion,
  fueraDePlazo,
  siguienteNumeroDevolucion,
} from "@/lib/reglas/devoluciones";
import type { MermaInput, ProductoInput } from "@/schemas/producto.schema";
import type { SubcategoriaInput } from "@/schemas/subcategoria.schema";
import type {
  AvisoCosto,
  Compra,
  DetalleProveedor,
  EstadoReclamo,
  ProductoDeProveedor,
  Proveedor,
  Reclamo,
  ResultadoCompra,
  ResumenProveedor,
} from "@/types/proveedor";
import type { CompraInput, ProveedorInput, ResolverReclamoInput } from "@/schemas/proveedor.schema";
import { aplicarCompra, construirHistorial, sumarAlStock } from "@/lib/reglas/compras";
import { consumirLotes, enUnidades, programarPrecio } from "@/lib/reglas/lotes";
import {
  formatoNumeroComprobante,
  leerNumeroComprobante,
  nombreLinea,
  siguienteNumeroComprobante,
} from "@/lib/comprobante";
import { diaDeGuatemala } from "@/lib/fechas";
import type { ArchivoAdjunto, Entrada, EntradaServicio, EntradaTramite } from "@/types/entrada";
import type { EntradaServicioInput, EntradaTramiteInput } from "@/schemas/entrada.schema";
import {
  calcularSaldo,
  cargosPendientes,
  debeDesde,
  montoPagoCargos,
  totalCargo,
} from "@/lib/reglas/cuentas";
import { normalizar } from "@/lib/reglas/busqueda";
import type { EntregaInput } from "@/schemas/caja.schema";
import { costoActual } from "@/lib/reglas/reportes";
import { notificacionesSinLeer } from "@/lib/datos/mock/notificaciones";
import { toca as tocaRecordatorio } from "@/lib/reglas/recordatorios";
import type { Contadores } from "@/types/contadores";
import type { Comprobante, LineaCarrito, ValeDescuento } from "@/types/movimiento";
import { cobradoDeLinea, precioPagado, repartirVale, validarVale } from "@/lib/reglas/descuento";
import type {
  Cargo,
  CuentaPendiente,
  DetalleCuenta,
  PagoCuenta,
  ResumenCuenta,
  ResumenPendientes,
  ActividadPendiente,
} from "@/types/pendiente";
import type { EstadoProceso } from "@/types/estados";
import type {
  ArchivoEntrega,
  EnProceso,
  TarjetaSat,
  Historial,
  ServicioEnProceso,
  TramiteEnProceso,
} from "@/types/proceso";
import type { Categoria, Producto, ProductoVenta, Subcategoria } from "@/types/producto";
import { servicioActivo, type ServicioTecnico } from "@/types/servicio";
import {
  type ModuloTramite,
  type Tramite,
  tramiteActivo,
  type TramiteAdmin,
} from "@/types/tramite";
import type { EventoHistorial } from "@/types/inventario";
import type { ResultadoVenta } from "@/types/venta";
import type { ResumenEmpleado } from "@/types/dashboard";

/**
 * Capa de datos: el ÚNICO lugar donde las pantallas piden información.
 * Hoy devuelve los datos de prueba de lib/mocks. Cuando exista el backend, cada función
 * llamará a `${BACKEND_URL}/api/...` con el token de la sesión y las pantallas no cambian.
 *
 * Se ejecuta solo en el servidor ("server-only"): aquí se decide qué datos sensibles
 * (costo, margen, stock exacto) llegan al navegador según el rol.
 */

/** Qué categorías administra cada rol (sección 17). */
/** Orden de texto exacto (sirve para fechas ISO): el mismo que `.sort()` sin comparar. */
function porTexto(a: string, b: string): number {
  if (a < b) return -1;
  return a > b ? 1 : 0;
}

export const CATEGORIAS_ADMIN: Record<Exclude<Rol, "empleado">, Categoria[]> = {
  paola: ["libreria", "varios"],
  oscar: ["tecnologia"],
};

/**
 * Salen unidades del stock (venta, fiado, merma, consumo, cambio): se descuentan primero de
 * las compras anteriores. Devuelve el costo de esa presentación según el lote del que salió.
 * Si con eso se acabaron las anteriores y había precio programado, entra y se avisa.
 */
function salidaDeLotes(
  producto: Producto,
  presentacion: "unidad" | "paquete",
  cantidad: number,
  ahora: Date,
): number | undefined {
  const r = consumirLotes(producto, enUnidades(producto, presentacion, cantidad));
  const programado = producto.precioProgramado;
  Object.assign(producto, r.producto);
  if (!r.producto.lotes) delete producto.lotes;
  if (r.precioAplicado && programado) {
    delete producto.precioProgramado;
    almacen().preciosAplicados.push({
      productoId: producto.id,
      precio: programado.precio,
      precioPaquete: programado.precioPaquete,
      fecha: ahora.toISOString(),
    });
  }
  if (r.costoUnitario === undefined) return undefined;
  return presentacion === "paquete"
    ? centavos(r.costoUnitario * (producto.fraccionable?.unidadesPorPaquete ?? 1))
    : r.costoUnitario;
}

function avisarParecidos(datos: ProductoInput, excluirId?: string) {
  const parecidos = productosParecidos(
    almacen().productos,
    datos.nombre,
    datos.categoria,
    excluirId,
  );
  if (parecidos.length > 0) throw new ProductoParecidoError(parecidos);
}

/** Catálogo para vender (vista Empleado): sin costo ni stock exacto. */
export async function obtenerCatalogoVenta(categoria: Categoria): Promise<ProductoVenta[]> {
  return almacen()
    .productos.filter((p) => p.activo && p.categoria === categoria)
    .map(aVistaEmpleado);
}

/** Todos los productos que se pueden vender, para el buscador y el lector de código de barras. */
export async function obtenerTodosParaVenta(): Promise<ProductoVenta[]> {
  return almacen()
    .productos.filter((p) => p.activo)
    .map(aVistaEmpleado);
}

/** Productos completos (con costo y stock exacto) solo para quien administra esa categoría. */
export async function obtenerProductosAdmin(rol: Rol, categoria: Categoria): Promise<Producto[]> {
  if (rol === "empleado" || !CATEGORIAS_ADMIN[rol].includes(categoria)) throw new SinPermisoError();
  return almacen().productos.filter((p) => p.categoria === categoria);
}

// ─── Administración de productos (Paola: Librería y Varios, Oscar: Tecnología) ───

export async function obtenerProveedores(): Promise<Proveedor[]> {
  return almacen().proveedores.filter((p) => p.activo);
}

/** Código sugerido para un producto nuevo de esa categoría. */
export async function sugerirCodigo(rol: Rol, categoria: Categoria): Promise<string> {
  exigirCategoria(rol, categoria);
  return siguienteCodigo(almacen().productos, categoria);
}

function exigirCategoria(rol: Rol, categoria: Categoria) {
  if (rol === "empleado" || !CATEGORIAS_ADMIN[rol].includes(categoria)) throw new SinPermisoError();
}

function productoAdministrado(rol: Rol, id: string): Producto {
  const producto = almacen().productos.find((p) => p.id === id);
  if (!producto) throw new ReglaNegocioError("Ese producto ya no existe");
  exigirCategoria(rol, producto.categoria);
  return producto;
}

/**
 * El código interno y los códigos de barras (unidad y caja) no se repiten en todo el
 * catálogo: el escáner los usa para saber qué producto y qué presentación vender.
 */
function validarCodigosUnicos(datos: ProductoInput, excluirId?: string) {
  const barras = (datos.codigoBarras || datos.codigo).toUpperCase();
  const barrasCaja = datos.fraccionable?.codigoBarrasPaquete?.toUpperCase();
  for (const p of almacen().productos) {
    if (p.id === excluirId) continue;
    if (p.codigo === datos.codigo) {
      throw new ReglaNegocioError(`El código ${datos.codigo} ya es de "${p.nombre}"`);
    }
    const ocupados = [p.codigo, p.codigoBarras.toUpperCase()];
    if (p.fraccionable?.codigoBarrasPaquete) {
      ocupados.push(p.fraccionable.codigoBarrasPaquete.toUpperCase());
    }
    if (ocupados.includes(barras)) {
      throw new ReglaNegocioError(`Ese código de barras ya es de "${p.nombre}"`);
    }
    if (barrasCaja && ocupados.includes(barrasCaja)) {
      throw new ReglaNegocioError(`El código de la caja ya es de "${p.nombre}"`);
    }
  }
}

/** Guarda la foto (ya leída) revisando que de verdad sea JPG, PNG o WebP. Devuelve su URL. */
export function guardarFoto(foto: Uint8Array): string {
  if (foto.byteLength > MAX_BYTES_FOTO) throw new ReglaNegocioError("La foto pesa más de 2 MB");
  const tipo = detectarTipo(foto);
  if (tipo !== "image/jpeg" && tipo !== "image/png" && tipo !== "image/webp") {
    throw new ReglaNegocioError("La foto debe ser JPG, PNG o WebP");
  }
  const id = `IMG-${crypto.randomUUID()}`;
  almacen().imagenes.set(id, { tipo, datos: foto });
  return `/api/imagenes/${id}`;
}

export function borrarFoto(url?: string) {
  const id = url?.match(/^\/api\/imagenes\/(IMG-[\w-]+)$/)?.[1];
  if (id) almacen().imagenes.delete(id);
}

export async function crearProducto(
  rol: Rol,
  datos: ProductoInput,
  foto?: Uint8Array,
  /** Ya confirmaron que es otro producto aunque el nombre se parezca. */
  confirmado = false,
): Promise<Producto> {
  exigirCategoria(rol, datos.categoria);
  validarCodigosUnicos(datos);
  if (!confirmado) avisarParecidos(datos);
  if (datos.proveedorId && !almacen().proveedores.some((p) => p.id === datos.proveedorId)) {
    throw new ReglaNegocioError("Ese proveedor no existe");
  }
  const producto = crearDesdeFormulario(`p-${crypto.randomUUID()}`, datos);
  if (foto) producto.imagenUrl = guardarFoto(foto);
  almacen().productos.push(producto);
  return producto;
}

/**
 * Editar datos y precios. `foto`: nueva foto; `null`: quitar la foto; `undefined`: dejarla.
 * La categoría no cambia (Paola no puede pasar un producto a Tecnología).
 */
export async function editarProducto(
  rol: Rol,
  id: string,
  datos: ProductoInput,
  foto?: Uint8Array | null,
  confirmado = false,
): Promise<Producto> {
  const producto = productoAdministrado(rol, id);
  // Solo si le cambiaron el nombre: si no, se avisaría cada vez que guardan.
  if (!confirmado && normalizar(datos.nombre) !== normalizar(producto.nombre)) {
    avisarParecidos(datos, id);
  }
  if (datos.categoria !== producto.categoria) {
    throw new ReglaNegocioError("La categoría de un producto no se cambia");
  }
  validarCodigosUnicos(datos, id);
  if (datos.proveedorId && !almacen().proveedores.some((p) => p.id === datos.proveedorId)) {
    throw new ReglaNegocioError("Ese proveedor no existe");
  }
  let editado: Producto;
  try {
    editado = aplicarEdicion(producto, datos);
  } catch (e) {
    throw new ReglaNegocioError((e as Error).message);
  }
  if (foto) {
    editado.imagenUrl = guardarFoto(foto);
    borrarFoto(producto.imagenUrl);
  } else if (foto === null) {
    borrarFoto(producto.imagenUrl);
    editado.imagenUrl = undefined;
  }
  Object.assign(producto, editado);
  return producto;
}

/** Desactivar (deja de venderse, conserva historial) o reactivar. Nunca se borra. */
export async function cambiarActivoProducto(
  rol: Rol,
  id: string,
  activo: boolean,
): Promise<Producto> {
  const producto = productoAdministrado(rol, id);
  producto.activo = activo;
  return producto;
}

/** Merma registrada por Paola/Oscar desde inventario (dañado, vencido…): descuenta stock. */
export async function registrarMermaAdmin(
  rol: Rol,
  datos: MermaInput,
  usuario: string,
  ahora = new Date(),
): Promise<Producto> {
  const producto = productoAdministrado(rol, datos.productoId);
  if (datos.presentacion === "paquete" && !producto.fraccionable) {
    throw new ReglaNegocioError("Este producto no se maneja por paquete");
  }
  try {
    producto.stock = descontarStock(producto.stock, datos.presentacion, datos.cantidad);
  } catch (e) {
    throw new ReglaNegocioError((e as Error).message);
  }
  salidaDeLotes(producto, datos.presentacion, datos.cantidad, ahora);
  almacen().movimientos.push({
    id: `M-${crypto.randomUUID()}`,
    tipo: "merma",
    productoId: producto.id,
    presentacion: datos.presentacion,
    cantidad: datos.cantidad,
    motivo: datos.motivo.trim(),
    fecha: ahora.toISOString(),
    registradoPor: usuario,
  });
  return producto;
}

// ─── Proveedores, compras y reclamos (Paola: Librería y Varios, Oscar: Tecnología) ───

/** Paola y Oscar administran proveedores; el Empleado no. */
function exigirAdmin(rol: Rol) {
  if (rol !== "paola" && rol !== "oscar") throw new SinPermisoError();
}

function proveedorExistente(id: string): Proveedor {
  const p = almacen().proveedores.find((x) => x.id === id);
  if (!p) throw new ReglaNegocioError("Ese proveedor ya no existe");
  return p;
}

/** "2026-11" del mes en curso, en hora de Guatemala. */
const mesDe = (fecha: string | Date) => diaDeGuatemala(fecha).slice(0, 7);

export async function obtenerProveedoresAdmin(
  rol: Rol,
  ahora = new Date(),
): Promise<ResumenProveedor[]> {
  exigirAdmin(rol);
  const a = almacen();
  const mes = mesDe(ahora);
  return a.proveedores
    .map((p) => {
      const compras = a.compras.filter((c) => c.proveedorId === p.id);
      const delMes = compras.filter((c) => mesDe(c.fecha) === mes);
      return {
        ...p,
        ultimaCompra: compras
          .map((c) => c.fecha)
          .sort(porTexto)
          .at(-1),
        totalMes: centavos(delMes.reduce((t, c) => t + c.total, 0)),
        comprasMes: delMes.length,
        reclamosPendientes: a.reclamos.filter(
          (r) => r.proveedorId === p.id && r.estado === "pendiente",
        ).length,
      };
    })
    .sort((x, y) => x.nombre.localeCompare(y.nombre, "es"));
}

export async function obtenerDetalleProveedor(
  rol: Rol,
  id: string,
  ahora = new Date(),
): Promise<DetalleProveedor | null> {
  exigirAdmin(rol);
  const a = almacen();
  const proveedor = (await obtenerProveedoresAdmin(rol, ahora)).find((p) => p.id === id);
  if (!proveedor) return null;
  const producto = (pid: string) => a.productos.find((p) => p.id === pid);
  const compras = a.compras
    .filter((c) => c.proveedorId === id)
    .sort((x, y) => y.fecha.localeCompare(x.fecha))
    .map((c) => ({
      ...c,
      lineas: c.lineas.map((l) => {
        const p = producto(l.productoId);
        return {
          ...l,
          nombre: p?.nombre ?? "Producto eliminado",
          codigo: p?.codigo ?? "",
          nombrePaquete: p?.fraccionable?.nombrePaquete,
        };
      }),
    }));
  const surte = new Set([
    ...a.productos.filter((p) => p.proveedorId === id).map((p) => p.id),
    ...compras.flatMap((c) => c.lineas.map((l) => l.productoId)),
  ]);
  const anio = diaDeGuatemala(ahora).slice(0, 4);
  return {
    proveedor,
    compras,
    reclamos: a.reclamos
      .filter((r) => r.proveedorId === id)
      .sort(
        (x, y) =>
          Number(x.estado !== "pendiente") - Number(y.estado !== "pendiente") ||
          y.fecha.localeCompare(x.fecha),
      )
      .map((r) => ({
        ...r,
        nombre: producto(r.productoId)?.nombre ?? "Producto eliminado",
        nombrePaquete: producto(r.productoId)?.fraccionable?.nombrePaquete,
        factura:
          a.compras.find((c) => c.id === r.compraId)?.factura ??
          (r.devolucionId
            ? `Devolución de cliente ${a.devoluciones.find((d) => d.id === r.devolucionId)?.numero ?? ""}`.trim()
            : undefined),
      })),
    comprasAnio: compras.filter((c) => diaDeGuatemala(c.fecha).startsWith(anio)).length,
    productosQueSurte: surte.size,
    pedidosAbiertos: a.pedidos
      .filter((p) => p.proveedorId === id && p.admin === rol && pedidoAbierto(p))
      .sort((x, y) => x.fecha.localeCompare(y.fecha))
      .map((p) => ({
        id: p.id,
        numero: p.numero,
        fecha: p.fecha,
        porLlegar: p.lineas.filter((l) => faltan(l) > 0).length,
      })),
    productos: productosDeProveedor(
      id,
      a.productos,
      a.compras,
      a.proveedores,
      CATEGORIAS_ADMIN[rol as "paola" | "oscar"],
    ),
  };
}

/** Lo que se le compra a cada proveedor (para Nuevo pedido), por id de proveedor. */
export async function obtenerProductosPorProveedor(
  rol: Rol,
): Promise<Record<string, ProductoDeProveedor[]>> {
  exigirAdmin(rol);
  const a = almacen();
  const categorias = CATEGORIAS_ADMIN[rol as "paola" | "oscar"];
  return Object.fromEntries(
    a.proveedores
      .filter((p) => p.activo)
      .map((p) => [
        p.id,
        productosDeProveedor(p.id, a.productos, a.compras, a.proveedores, categorias),
      ]),
  );
}

export async function crearProveedor(rol: Rol, datos: ProveedorInput): Promise<Proveedor> {
  exigirAdmin(rol);
  const repetido = almacen().proveedores.find(
    (p) => normalizar(p.nombre) === normalizar(datos.nombre),
  );
  if (repetido) throw new ReglaNegocioError(`Ya existe "${repetido.nombre}"`);
  const proveedor: Proveedor = { id: `prov-${crypto.randomUUID()}`, ...datos, activo: true };
  almacen().proveedores.push(proveedor);
  return proveedor;
}

export async function editarProveedor(
  rol: Rol,
  id: string,
  datos: ProveedorInput,
): Promise<Proveedor> {
  exigirAdmin(rol);
  const proveedor = proveedorExistente(id);
  const repetido = almacen().proveedores.find(
    (p) => p.id !== id && normalizar(p.nombre) === normalizar(datos.nombre),
  );
  if (repetido) throw new ReglaNegocioError(`Ya existe "${repetido.nombre}"`);
  // Los campos opcionales que se dejan vacíos se borran.
  Object.assign(proveedor, {
    nombre: datos.nombre,
    surte: datos.surte,
    nit: datos.nit,
    contacto: datos.contacto,
    telefono: datos.telefono,
    correo: datos.correo,
    direccion: datos.direccion,
    diasVisita: datos.diasVisita,
    notas: datos.notas,
  });
  return proveedor;
}

/** Inactivar (deja de salir al registrar compras y en el producto) o reactivar. Nunca se borra. */
export async function cambiarActivoProveedor(rol: Rol, id: string, activo: boolean) {
  exigirAdmin(rol);
  proveedorExistente(id).activo = activo;
}

/**
 * Registrar compra (pantalla 19), todo o nada:
 * - Suma al stock lo que llegó bueno; el costo pasa a ser el de esta compra (último costo).
 * - Lo dañado no entra al stock: queda como reclamo pendiente con el proveedor.
 * Paola solo compra productos de Librería y Varios; Oscar, de Tecnología.
 */
export async function registrarCompra(
  rol: Rol,
  datos: CompraInput,
  usuario: string,
  ahora = new Date(),
): Promise<ResultadoCompra> {
  exigirAdmin(rol);
  const a = almacen();
  const proveedor = proveedorExistente(datos.proveedorId);
  if (!proveedor.activo) throw new ReglaNegocioError("Ese proveedor está inactivo");
  if (diaDeGuatemala(`${datos.fecha}T12:00:00-06:00`) > diaDeGuatemala(ahora)) {
    throw new ReglaNegocioError("La fecha de recepción no puede ser futura");
  }
  const ids = datos.lineas.map((l) => `${l.productoId}|${l.presentacion}`);
  if (new Set(ids).size !== ids.length) {
    throw new ReglaNegocioError("Un producto está repetido en la lista: suma las cantidades");
  }

  // Primero se calcula todo sobre copias; si algo falla, no se guarda nada.
  // Si un producto llega por caja y por unidad, las dos líneas se aplican una tras otra.
  const copias = new Map<string, { original: Producto; nuevo: Producto }>();
  const avisos: AvisoCosto[] = [];
  for (const l of datos.lineas) {
    const original = a.productos.find((p) => p.id === l.productoId);
    if (!original) throw new ReglaNegocioError("Uno de los productos ya no existe");
    exigirCategoria(rol, original.categoria);
    if (l.presentacion === "paquete" && !original.fraccionable) {
      throw new ReglaNegocioError(`${original.nombre} no se maneja por caja`);
    }
    const base = copias.get(original.id)?.nuevo ?? original;
    const r = aplicarCompra(base, l);
    copias.set(original.id, { original, nuevo: r.producto });
    if (r.aviso) avisos.push(r.aviso);
  }

  // Hora: si es de hoy, la hora actual; si es de otro día, mediodía de ese día.
  const hoy = diaDeGuatemala(ahora) === datos.fecha;
  const fecha = hoy ? ahora.toISOString() : new Date(`${datos.fecha}T12:00:00-06:00`).toISOString();
  const lineas = datos.lineas.map((l) => ({
    productoId: l.productoId,
    presentacion: l.presentacion,
    cantidad: l.cantidad,
    danadas: l.danadas,
    costoUnitario: centavos(l.costoUnitario),
    subtotal: centavos((l.cantidad + l.danadas) * l.costoUnitario),
  }));
  const compra: Compra = {
    id: `C-${crypto.randomUUID()}`,
    proveedorId: proveedor.id,
    fecha,
    factura: datos.factura,
    lineas,
    total: centavos(lineas.reduce((t, l) => t + l.subtotal, 0)),
    registradoPor: usuario,
  };

  for (const { original, nuevo } of copias.values()) {
    Object.assign(original, nuevo);
    // Si el producto no tenía proveedor, queda con este.
    original.proveedorId ??= proveedor.id;
  }
  a.compras.push(compra);
  let reclamos = 0;
  for (const l of datos.lineas.filter((x) => x.danadas > 0)) {
    a.reclamos.push({
      id: `R-${crypto.randomUUID()}`,
      proveedorId: proveedor.id,
      compraId: compra.id,
      productoId: l.productoId,
      presentacion: l.presentacion,
      cantidad: l.danadas,
      costoUnitario: centavos(l.costoUnitario),
      motivo: l.motivoDano,
      fecha,
      estado: "pendiente",
    });
    reclamos++;
  }
  return { compra, avisos, reclamos };
}

/**
 * Resolver un reclamo: nos repusieron (entra al stock), nos devolvieron el dinero
 * o se perdió (no entra al stock; cuenta como pérdida en los reportes).
 */
export async function resolverReclamo(
  rol: Rol,
  id: string,
  datos: ResolverReclamoInput,
  usuario: string,
  ahora = new Date(),
): Promise<Reclamo> {
  exigirAdmin(rol);
  const a = almacen();
  const reclamo = a.reclamos.find((r) => r.id === id);
  if (!reclamo) throw new ReglaNegocioError("Ese reclamo ya no existe");
  if (reclamo.estado !== "pendiente") throw new ReglaNegocioError("Ese reclamo ya se resolvió");
  const producto = a.productos.find((p) => p.id === reclamo.productoId);
  if (!producto) throw new ReglaNegocioError("El producto ya no existe");
  exigirCategoria(rol, producto.categoria);
  if (datos.estado === "repuesto") {
    producto.stock = sumarAlStock(producto.stock, reclamo.presentacion, reclamo.cantidad);
  }
  const maximo = centavos(reclamo.cantidad * reclamo.costoUnitario);
  if (datos.estado === "reembolsado" && datos.monto !== undefined && datos.monto > maximo) {
    throw new ReglaNegocioError(
      `El reembolso no puede ser mayor a lo que costó (Q ${maximo.toFixed(2)})`,
    );
  }
  reclamo.estado = datos.estado as EstadoReclamo;
  reclamo.resolucion = {
    fecha: ahora.toISOString(),
    por: usuario,
    ...(datos.estado === "reembolsado" && { monto: centavos(datos.monto ?? maximo) }),
    ...(datos.nota && { nota: datos.nota }),
  };
  return reclamo;
}

// ─── Devoluciones de clientes ────────────────────────────────

/** Cuántas de esa línea de la venta ya se devolvieron antes. */
/** Devoluciones que ya se hicieron con una boleta, de la más vieja a la más nueva. */
function devolucionesDeBoleta(comprobanteId: string) {
  return almacen()
    .devoluciones.filter((d) => d.comprobanteId === comprobanteId)
    .sort((x, y) => x.fecha.localeCompare(y.fecha));
}

function yaDevueltas(comprobanteId: string, productoId: string, presentacion: string) {
  return almacen()
    .devoluciones.filter((d) => d.comprobanteId === comprobanteId)
    .flatMap((d) => d.devuelto)
    .filter((l) => l.productoId === productoId && l.presentacion === presentacion)
    .reduce((t, l) => t + l.cantidad, 0);
}

/** Producto de una línea del comprobante (las ventas viejas solo guardaban el código). */
function productoDeLinea(l: Comprobante["lineas"][number]) {
  const ps = almacen().productos;
  return l.productoId
    ? ps.find((p) => p.id === l.productoId)
    : ps.find((p) => p.codigo === l.codigo);
}

/** Buscar la venta por el número del comprobante (cualquier empleado la puede buscar). */
export async function buscarVentaParaDevolucion(
  numero: string,
  ahora = new Date(),
): Promise<VentaParaDevolucion | null> {
  const n = leerNumeroComprobante(numero);
  if (!n) return null;
  const c = almacen().comprobantes.find((x) => x.numero === n);
  if (!c) return null;
  return {
    id: c.id,
    numero: c.numero,
    fecha: c.fecha,
    atendio: c.atendio,
    dias: diasEntre(diaDeGuatemala(c.fecha), diaDeGuatemala(ahora)),
    anteriores: devolucionesDeBoleta(c.id).map((d) => ({
      numero: d.numero,
      fecha: d.fecha,
      atendio: d.atendio,
      ...(d.autorizo && { autorizo: d.autorizo }),
      devuelto: d.devuelto.map((l) => ({
        nombre: nombreLinea(l),
        cantidad: l.cantidad,
        estado: l.estado,
      })),
      llevo: d.llevo.map((l) => ({ nombre: nombreLinea(l), cantidad: l.cantidad })),
    })),
    lineas: c.lineas.flatMap((l) => {
      const p = productoDeLinea(l);
      if (!p) return [];
      const devueltas = yaDevueltas(c.id, p.id, l.presentacion);
      return [
        {
          productoId: p.id,
          codigo: l.codigo,
          nombre: l.nombre,
          presentacion: l.presentacion,
          nombrePaquete: l.nombrePaquete,
          precioUnitario: precioPagado(l),
          vendidas: l.cantidad,
          devueltas,
          disponibles: Math.max(0, l.cantidad - devueltas),
        },
      ];
    }),
  };
}

/**
 * Devolución de un cliente (solo ventas pagadas), todo o nada:
 * - Hasta 3 días desde la compra; después, con la autorización de Paola u Oscar.
 * - Con comprobante vale lo que pagó; sin comprobante, el precio actual.
 * - Buen estado: vuelve al stock. Defectuoso: no vuelve; queda como reclamo al proveedor.
 * - Nunca se devuelve dinero: el saldo se usa completo en lo que se lleva; si se pasa, paga la diferencia.
 */
export async function registrarDevolucion(
  datos: DevolucionInput,
  vendedor: Vendedor,
  ahora = new Date(),
): Promise<ResultadoDevolucion> {
  const a = almacen();
  const hoy = diaDeGuatemala(ahora);
  const comprobante = datos.comprobanteId
    ? a.comprobantes.find((c) => c.id === datos.comprobanteId)
    : undefined;
  if (datos.comprobanteId && !comprobante) throw new ReglaNegocioError("Esa venta no existe");
  const fechaCompra = comprobante ? diaDeGuatemala(comprobante.fecha) : datos.fechaCompra!;
  if (fechaCompra > hoy) throw new ReglaNegocioError("La fecha de compra no puede ser futura");
  const dias = diasEntre(fechaCompra, hoy);
  if (fueraDePlazo(dias) && !datos.autorizo) {
    throw new ReglaNegocioError(
      `Pasaron ${dias} días desde la compra: necesita la autorización de Paola u Oscar`,
    );
  }
  const anteriores = comprobante ? devolucionesDeBoleta(comprobante.id) : [];

  const porId = new Map(a.productos.map((p) => [p.id, p]));
  const stocks = new Map<string, Producto["stock"]>();
  const stockDe = (p: Producto) => stocks.get(p.id) ?? p.stock;

  // 1. Lo que devuelve: cuánto vale y qué vuelve al stock.
  const claves = new Set<string>();
  const pedidasDeLinea = new Map<string, number>();
  const devuelto: LineaDevuelta[] = datos.devuelto.map((d) => {
    const p = porId.get(d.productoId);
    if (!p) throw new ReglaNegocioError("Uno de los productos devueltos ya no existe");
    const clave = `${p.id}|${d.presentacion}|${d.estado}`;
    if (claves.has(clave))
      throw new ReglaNegocioError(`${p.nombre} está repetido: suma las cantidades`);
    claves.add(clave);
    let precioUnitario: number;
    let valor: number | undefined;
    if (comprobante) {
      const l = comprobante.lineas.find(
        (x) => productoDeLinea(x)?.id === p.id && x.presentacion === d.presentacion,
      );
      if (!l) throw new ReglaNegocioError(`${p.nombre} no está en esa venta`);
      const k = `${p.id}|${d.presentacion}`;
      const pedidas = (pedidasDeLinea.get(k) ?? 0) + d.cantidad;
      pedidasDeLinea.set(k, pedidas);
      const disponibles = l.cantidad - yaDevueltas(comprobante.id, p.id, d.presentacion);
      if (pedidas > disponibles) {
        throw new ReglaNegocioError(
          disponibles > 0
            ? `De ${p.nombre} solo se pueden devolver ${disponibles}`
            : `${p.nombre} ya se devolvió completo`,
        );
      }
      // Con vale de descuento se reconoce lo que pagó de verdad, no el precio de lista.
      precioUnitario = precioPagado(l);
      // Proporcional a lo pagado, contando lo que ya se devolvió antes: entre todas las
      // devoluciones de la línea suman exactamente lo que pagó (ni un centavo de más).
      if (l.descuento) {
        const pagado = cobradoDeLinea(l);
        const antes = l.cantidad - disponibles + (pedidas - d.cantidad);
        const hasta = (n: number) => centavos((pagado * n) / l.cantidad);
        valor = centavos(hasta(antes + d.cantidad) - hasta(antes));
      }
    } else {
      if (d.presentacion === "paquete" && !p.fraccionable) {
        throw new ReglaNegocioError(`${p.nombre} no se vende por caja`);
      }
      precioUnitario = d.presentacion === "paquete" ? p.fraccionable!.precioPaquete : p.precio;
    }
    if (d.estado === "buen_estado")
      stocks.set(p.id, sumarAlStock(stockDe(p), d.presentacion, d.cantidad));
    return {
      productoId: p.id,
      codigo: p.codigo,
      nombre: p.nombre,
      presentacion: d.presentacion,
      ...(d.presentacion === "paquete" && {
        nombrePaquete: p.fraccionable?.nombrePaquete ?? "Paquete",
      }),
      cantidad: d.cantidad,
      precioUnitario,
      subtotal: valor ?? centavos(precioUnitario * d.cantidad),
      estado: d.estado,
      ...(d.nota && { nota: d.nota }),
    };
  });
  const saldo = centavos(devuelto.reduce((t, l) => t + l.subtotal, 0));
  // Boleta ya usada (y todavía queda algo por devolver): solo si Paola u Oscar lo autorizan.
  if (anteriores.length > 0 && !datos.autorizo) {
    throw new ReglaNegocioError(
      `Esta boleta ya se usó en la devolución ${anteriores.map((d) => d.numero).join(", ")}: necesita la autorización de Paola u Oscar`,
    );
  }

  // 2. Lo que se lleva: como una venta (precio con mayoreo, stock, producto activo).
  const lineasLlevo: LineaCarrito[] = datos.llevo.map((l) => ({ ...l, tipo: "venta" }));
  const ids = lineasLlevo.map((l) => `${l.productoId}|${l.presentacion}`);
  if (new Set(ids).size !== ids.length) {
    throw new ReglaNegocioError("Un producto que se lleva está repetido: suma las cantidades");
  }
  for (const l of lineasLlevo) {
    const p = porId.get(l.productoId);
    if (!p || !p.activo)
      throw new ReglaNegocioError("Uno de los productos que se lleva ya no existe");
    const error = validarLinea(l, aVistaEmpleado(p));
    if (error) throw new ReglaNegocioError(`${p.nombre}: ${error}`);
    try {
      stocks.set(p.id, descontarStock(stockDe(p), l.presentacion, l.cantidad));
    } catch (e) {
      throw new ReglaNegocioError(`${p.nombre}: ${(e as Error).message}`);
    }
  }
  const calculado = calcularCarrito(
    lineasLlevo,
    new Map([...porId].map(([id, p]) => [id, aVistaEmpleado(p)])),
  );
  const llevo = generarComprobante(calculado, {
    id: "x",
    numero: "",
    fecha: "",
    atendio: "",
    usuario: "",
  })!.lineas;
  const totalLlevo = calculado.total;
  const { falta, diferencia } = cuadreCambio(saldo, totalLlevo);
  if (falta > 0) {
    throw new ReglaNegocioError(
      `Falta escoger ${formatQ(falta)}: el saldo a favor se usa completo, no se devuelve dinero`,
    );
  }

  // 3. Todo validado: se guarda.
  const numero = siguienteNumeroDevolucion(
    a.contadores.devolucion,
    new Set(a.devoluciones.map((d) => d.numero)),
  );
  const devolucion: Devolucion = {
    id: `D-${crypto.randomUUID()}`,
    numero: formatoNumeroDevolucion(numero),
    fecha: ahora.toISOString(),
    atendio: vendedor.nombre,
    usuario: vendedor.usuario,
    ...(comprobante && {
      comprobanteId: comprobante.id,
      numeroCompra: comprobante.numero,
      vez: anteriores.length + 1,
    }),
    fechaCompra,
    dias,
    ...((fueraDePlazo(dias) || anteriores.length > 0) &&
      datos.autorizo && { autorizo: datos.autorizo }),
    devuelto,
    saldo,
    llevo,
    totalLlevo,
    diferencia,
  };
  for (const [id, stock] of stocks) porId.get(id)!.stock = stock;
  // Lo que se lleva sale de los lotes más viejos, como una venta.
  for (const l of datos.llevo) {
    salidaDeLotes(porId.get(l.productoId)!, l.presentacion, l.cantidad, ahora);
  }
  for (const l of devuelto.filter((x) => x.estado === "defectuoso")) {
    const p = porId.get(l.productoId)!;
    // Sin proveedor no hay a quién reclamarle: queda solo en la devolución (cuenta como pérdida).
    if (!p.proveedorId) continue;
    const costo = l.presentacion === "paquete" ? p.fraccionable?.costoPaquete : p.costo;
    a.reclamos.push({
      id: `R-${crypto.randomUUID()}`,
      proveedorId: p.proveedorId,
      devolucionId: devolucion.id,
      productoId: p.id,
      presentacion: l.presentacion,
      cantidad: l.cantidad,
      costoUnitario: costo ?? 0,
      motivo: l.nota ?? "Defectuoso (devolución de cliente)",
      fecha: devolucion.fecha,
      estado: "pendiente",
    });
  }
  a.devoluciones.push(devolucion);
  a.contadores.devolucion = numero;
  return {
    devolucion,
    productos: [...stocks.keys()].map((id) => aVistaEmpleado(porId.get(id)!)),
  };
}

/**
 * Devoluciones, las más recientes primero. El Empleado ve todas (pestaña "Hechas", para
 * buscarlas y reimprimirlas); Paola y Oscar, las que tocan productos de sus categorías.
 */
export async function obtenerDevoluciones(rol: Rol): Promise<Devolucion[]> {
  const a = almacen();
  const todas = [...a.devoluciones].sort((x, y) => y.fecha.localeCompare(x.fecha));
  if (rol === "empleado") return todas;
  exigirAdmin(rol);
  const mias = new Set(CATEGORIAS_ADMIN[rol as "paola" | "oscar"]);
  const categoria = new Map(a.productos.map((p) => [p.id, p.categoria]));
  return todas.filter((d) =>
    [...d.devuelto, ...d.llevo].some((l) => {
      const c = l.productoId && categoria.get(l.productoId);
      return c && mias.has(c);
    }),
  );
}

// ─── Pedidos al proveedor ────────────────────────────────────

function adminDe(rol: Rol): "paola" | "oscar" {
  exigirAdmin(rol);
  return rol as "paola" | "oscar";
}

function detallarLinea(l: LineaPedido): LineaPedidoDetallada {
  const p = l.productoId ? almacen().productos.find((x) => x.id === l.productoId) : undefined;
  if (!p) return { ...l, faltan: faltan(l) };
  return {
    ...l,
    nombre: p.nombre,
    codigo: p.codigo,
    categoria: p.categoria,
    nombrePaquete: p.fraccionable?.nombrePaquete,
    unidadesPorPaquete: p.fraccionable?.unidadesPorPaquete,
    stock: describirStock(p),
    costo: l.presentacion === "paquete" ? p.fraccionable?.costoPaquete : p.costo,
    faltan: faltan(l),
  };
}

function pedidoPropio(rol: Rol, id: string): Pedido {
  const admin = adminDe(rol);
  const pedido = almacen().pedidos.find((p) => p.id === id);
  if (!pedido || pedido.admin !== admin) throw new ReglaNegocioError("Ese pedido ya no existe");
  return pedido;
}

export async function obtenerPedidos(rol: Rol): Promise<ResumenPedido[]> {
  const admin = adminDe(rol);
  const a = almacen();
  return a.pedidos
    .filter((p) => p.admin === admin)
    .map((p) => ({
      id: p.id,
      numero: p.numero,
      proveedorId: p.proveedorId,
      proveedor: a.proveedores.find((x) => x.id === p.proveedorId)?.nombre ?? "Proveedor",
      fecha: p.fecha,
      creadoPor: p.creadoPor,
      estado: estadoPedido(p),
      productos: p.lineas.filter((l) => l.estado !== "movida").length,
      porLlegar: p.lineas.filter((l) => faltan(l) > 0).length,
      ultimaRecepcion: p.recepciones.at(-1)?.fecha,
    }))
    .sort((x, y) => y.fecha.localeCompare(x.fecha));
}

export async function obtenerPedido(rol: Rol, id: string): Promise<DetallePedido | null> {
  const admin = adminDe(rol);
  const a = almacen();
  const pedido = a.pedidos.find((p) => p.id === id && p.admin === admin);
  if (!pedido) return null;
  const proveedor = a.proveedores.find((p) => p.id === pedido.proveedorId);
  if (!proveedor) return null;
  return {
    ...pedido,
    proveedor,
    estado: estadoPedido(pedido),
    lineas: pedido.lineas.map(detallarLinea),
  };
}

/** Lo que falta de pedidos anteriores a ese proveedor (para pasarlo a un pedido nuevo). */
export async function obtenerPendientesAnteriores(
  rol: Rol,
  proveedorId: string,
  excepto?: string,
): Promise<PendienteAnterior[]> {
  const admin = adminDe(rol);
  return almacen()
    .pedidos.filter((p) => p.admin === admin && p.proveedorId === proveedorId && p.id !== excepto)
    .sort((x, y) => x.fecha.localeCompare(y.fecha))
    .flatMap((p) =>
      p.lineas
        .filter((l) => faltan(l) > 0)
        .map((l) => ({
          pedidoId: p.id,
          numero: p.numero,
          fecha: p.fecha,
          linea: detallarLinea(l),
        })),
    );
}

/** Revisa las líneas de un pedido nuevo o editado y las arma (sin guardar nada todavía). */
function armarLineas(rol: Rol, datos: PedidoInput, excepto?: string) {
  const a = almacen();
  const proveedor = proveedorExistente(datos.proveedorId);
  if (!proveedor.activo) throw new ReglaNegocioError("Ese proveedor está inactivo");
  const vistos = new Set<string>();
  const traer: LineaPedido[] = [];
  const lineas = datos.lineas.map((l): LineaPedido => {
    let nombre = l.nombre ?? "";
    if (l.productoId) {
      const p = a.productos.find((x) => x.id === l.productoId);
      if (!p) throw new ReglaNegocioError("Uno de los productos ya no existe");
      exigirCategoria(rol, p.categoria);
      if (l.presentacion === "paquete" && !p.fraccionable) {
        throw new ReglaNegocioError(`${p.nombre} no se maneja por caja`);
      }
      const clave = `${p.id}|${l.presentacion}`;
      if (vistos.has(clave)) {
        throw new ReglaNegocioError(`${p.nombre} está repetido en la lista: suma las cantidades`);
      }
      vistos.add(clave);
      nombre = p.nombre;
    }
    if (l.traerDe) {
      const anterior = a.pedidos.find((p) => p.id === l.traerDe!.pedidoId);
      const linea = anterior?.lineas.find((x) => x.id === l.traerDe!.lineaId);
      if (
        !anterior ||
        !linea ||
        anterior.id === excepto ||
        anterior.admin !== adminDe(rol) ||
        anterior.proveedorId !== proveedor.id ||
        faltan(linea) === 0
      ) {
        throw new ReglaNegocioError(`Lo pendiente de ${nombre} ya no está disponible`);
      }
      traer.push(linea);
    }
    return {
      id: `lp-${crypto.randomUUID()}`,
      ...(l.productoId && { productoId: l.productoId }),
      nombre,
      presentacion: l.presentacion,
      cantidad: l.cantidad,
      recibidas: 0,
      estado: "pendiente",
    };
  });
  return { proveedor, lineas, traer };
}

/** Nuevo pedido. Lo que se trae de pedidos anteriores queda allá como "pasó al P-000X". */
export async function crearPedido(
  rol: Rol,
  datos: PedidoInput,
  usuario: string,
  ahora = new Date(),
): Promise<Pedido> {
  const admin = adminDe(rol);
  const a = almacen();
  const { proveedor, lineas, traer } = armarLineas(rol, datos);
  const pedido: Pedido = {
    id: `ped-${crypto.randomUUID()}`,
    numero: siguienteNumeroPedido(a.pedidos),
    proveedorId: proveedor.id,
    admin,
    fecha: ahora.toISOString(),
    creadoPor: usuario,
    notas: datos.notas,
    lineas,
    recepciones: [],
  };
  a.pedidos.push(pedido);
  for (const l of traer) Object.assign(l, { estado: "movida", movidaA: pedido.numero });
  return pedido;
}

/** Editar: solo mientras no ha llegado nada. El proveedor no cambia. */
export async function editarPedido(rol: Rol, id: string, datos: PedidoInput): Promise<Pedido> {
  const pedido = pedidoPropio(rol, id);
  if (pedido.recepciones.length > 0 || estadoPedido(pedido) !== "pendiente") {
    throw new ReglaNegocioError("Este pedido ya no se puede editar: ya se revisó un paquete");
  }
  if (datos.proveedorId !== pedido.proveedorId) {
    throw new ReglaNegocioError("El proveedor de un pedido no se cambia");
  }
  const { lineas, traer } = armarLineas(rol, datos, id);
  // Lo que ya se pasó a otro pedido o ya no se pide se conserva (es historial).
  pedido.lineas = [...pedido.lineas.filter((l) => l.estado !== "pendiente"), ...lineas];
  pedido.notas = datos.notas;
  for (const l of traer) Object.assign(l, { estado: "movida", movidaA: pedido.numero });
  return pedido;
}

/**
 * Revisar paquete: se tacha lo que vino (con buenas, dañadas y costo) y lo que ya no se pide.
 * Lo que vino se registra como compra (suma al stock, último costo, reclamos por lo dañado).
 * Lo que no se marcó sigue pendiente para la próxima entrega. Todo o nada.
 */
export async function recibirPedido(
  rol: Rol,
  id: string,
  datos: RecibirPedidoInput,
  usuario: string,
  ahora = new Date(),
): Promise<ResultadoRecepcion> {
  const pedido = pedidoPropio(rol, id);
  if (!pedidoAbierto(pedido)) throw new ReglaNegocioError("Este pedido ya está cerrado");
  const linea = (lineaId: string) => {
    const l = pedido.lineas.find((x) => x.id === lineaId);
    if (!l || l.estado !== "pendiente") {
      throw new ReglaNegocioError("Uno de los productos ya no está pendiente en este pedido");
    }
    return l;
  };
  const ids = [...datos.lineas.map((l) => l.lineaId), ...datos.cancelar];
  if (new Set(ids).size !== ids.length) throw new ReglaNegocioError("Un producto está repetido");

  const llegaron = datos.lineas.map((r) => {
    const l = linea(r.lineaId);
    const productoId = l.productoId ?? r.productoId;
    if (!productoId) {
      throw new ReglaNegocioError(`Crea el producto "${l.nombre}" antes de recibirlo`);
    }
    if (l.productoId && r.productoId && r.productoId !== l.productoId) {
      throw new ReglaNegocioError(`El producto de "${l.nombre}" no coincide`);
    }
    if (l.productoId && r.presentacion !== l.presentacion) {
      throw new ReglaNegocioError(
        `${l.nombre} se pidió ${l.presentacion === "paquete" ? "por caja" : "por unidad"}`,
      );
    }
    return { l, r, productoId };
  });
  const cancelar = datos.cancelar.map(linea);

  let resultado: ResultadoCompra | undefined;
  if (llegaron.length > 0) {
    // registrarCompra revisa todo antes de guardar: si falla, el pedido no cambia.
    resultado = await registrarCompra(
      rol,
      {
        proveedorId: pedido.proveedorId,
        fecha: datos.fecha,
        factura: datos.factura,
        lineas: llegaron.map(({ r, productoId }) => ({
          productoId,
          presentacion: r.presentacion,
          cantidad: r.buenas,
          danadas: r.danadas,
          costoUnitario: r.costoUnitario,
          motivoDano: r.motivoDano,
        })),
      },
      usuario,
      ahora,
    );
  }

  for (const { l, r, productoId } of llegaron) {
    if (!l.productoId) {
      l.productoId = productoId;
      l.nombre = almacen().productos.find((p) => p.id === productoId)?.nombre ?? l.nombre;
      l.presentacion = r.presentacion;
    }
    l.recibidas += r.buenas + r.danadas;
    if (l.recibidas >= l.cantidad || r.noEsperarResto) l.estado = "completa";
  }
  for (const l of cancelar) l.estado = "cancelada";
  if (resultado) {
    pedido.recepciones.push({
      fecha: resultado.compra.fecha,
      por: usuario,
      compraId: resultado.compra.id,
      total: resultado.compra.total,
      factura: resultado.compra.factura,
    });
  }
  return {
    ...(resultado && { compra: { id: resultado.compra.id, total: resultado.compra.total } }),
    avisos: resultado?.avisos ?? [],
    reclamos: resultado?.reclamos ?? 0,
    estado: estadoPedido(pedido),
  };
}

/** Ya no esperar nada más: lo pendiente queda como "ya no se pide". */
export async function cerrarPedido(rol: Rol, id: string): Promise<EstadoPedido> {
  const pedido = pedidoPropio(rol, id);
  if (!pedidoAbierto(pedido)) throw new ReglaNegocioError("Este pedido ya está cerrado");
  for (const l of pedido.lineas) if (l.estado === "pendiente") l.estado = "cancelada";
  return estadoPedido(pedido);
}

/** Nuevo precio desde el aviso de "cambió el costo" (sin abrir Editar producto). */
/**
 * Nuevo precio de venta: ahora, o programado para cuando se acaben las unidades de compras
 * anteriores (si ya no quedan, entra de una vez). El precio actual se puede seguir cambiando.
 */
export async function cambiarPrecioProducto(
  rol: Rol,
  id: string,
  datos: NuevoPrecioInput,
  usuario = "",
  ahora = new Date(),
): Promise<{ producto: Producto; programado: boolean }> {
  const producto = productoAdministrado(rol, id);
  const precio = centavos(datos.precio);
  try {
    // Mismas reglas que un cambio inmediato (mayoreo más barato, que se venda por caja…).
    const conPrecio = cambiarPrecio(producto, datos.presentacion, precio);
    if (datos.cuando !== "al_acabarse") {
      Object.assign(producto, conPrecio);
      return { producto, programado: false };
    }
    if (datos.presentacion === "paquete" && producto.fraccionable?.vendeCaja === false) {
      throw new Error(`${producto.nombre} no se vende por caja`);
    }
    const r = programarPrecio(producto, datos.presentacion, precio, ahora.toISOString(), usuario);
    Object.assign(producto, r.producto);
    if (r.aplicado) delete producto.precioProgramado;
    return { producto, programado: !r.aplicado };
  } catch (e) {
    throw new ReglaNegocioError((e as Error).message);
  }
}

/** Quitar el precio programado: se queda el precio de hoy. */
export async function cancelarPrecioProgramado(rol: Rol, id: string): Promise<Producto> {
  const producto = productoAdministrado(rol, id);
  delete producto.precioProgramado;
  return producto;
}

/** Historial de un producto (kardex): ventas, fiados, compras, mermas, consumo, cajas abiertas. */
export async function obtenerHistorialProducto(
  rol: Rol,
  productoId: string,
): Promise<EventoHistorial[]> {
  const producto = productoAdministrado(rol, productoId);
  const a = almacen();
  const nombreProveedor = (id: string) =>
    a.proveedores.find((p) => p.id === id)?.nombre ?? "Proveedor";
  return construirHistorial(producto, {
    ventas: a.comprobantes.flatMap((c) =>
      c.lineas
        .filter((l) => (l.productoId ? l.productoId === producto.id : l.codigo === producto.codigo))
        .map((l) => ({
          fecha: c.fecha,
          presentacion: l.presentacion,
          cantidad: l.cantidad,
          comprobante: c.numero,
          por: c.atendio,
        })),
    ),
    fiados: a.cargos
      .filter((c) => c.productoId === producto.id)
      .map((c) => ({
        fecha: c.fecha,
        cantidad: c.cantidad,
        cuenta: a.cuentas.find((x) => x.id === c.cuentaId)?.nombre ?? "cliente",
        por: c.registradoPor,
      })),
    compras: a.compras.flatMap((c) =>
      c.lineas
        .filter((l) => l.productoId === producto.id && l.cantidad > 0)
        .map((l) => ({
          fecha: c.fecha,
          presentacion: l.presentacion,
          cantidad: l.cantidad,
          proveedor: nombreProveedor(c.proveedorId),
          factura: c.factura,
          por: c.registradoPor,
        })),
    ),
    movimientos: a.movimientos
      .filter((m) => m.productoId === producto.id)
      .map((m) => ({
        fecha: m.fecha,
        tipo: m.tipo,
        presentacion: m.presentacion,
        cantidad: m.cantidad,
        motivo: m.motivo,
        por: m.registradoPor,
      })),
    aperturas: a.conversiones
      .filter((c) => c.productoId === producto.id)
      .map((c) => ({ fecha: c.fecha, por: c.registradoPor, cantidad: c.cantidad })),
    reposiciones: a.reclamos
      .filter((r) => r.productoId === producto.id && r.estado === "repuesto" && r.resolucion)
      .map((r) => ({
        fecha: r.resolucion!.fecha,
        presentacion: r.presentacion,
        cantidad: r.cantidad,
        proveedor: nombreProveedor(r.proveedorId),
        por: r.resolucion!.por,
      })),
    devoluciones: a.devoluciones.flatMap((d) =>
      d.devuelto
        .filter((l) => l.productoId === producto.id && l.estado === "buen_estado")
        .map((l) => ({
          fecha: d.fecha,
          presentacion: l.presentacion,
          cantidad: l.cantidad,
          numero: d.numero,
          por: d.atendio,
        })),
    ),
    cambios: a.devoluciones.flatMap((d) =>
      d.llevo
        .filter((l) => l.productoId === producto.id)
        .map((l) => ({
          fecha: d.fecha,
          presentacion: l.presentacion,
          cantidad: l.cantidad,
          numero: d.numero,
          por: d.atendio,
        })),
    ),
  });
}

// ─── Subcategorías (Útiles escolares, Escritura, Folders…) ───

/** "Útiles  escolares" y "utiles escolares" son la misma subcategoría. */
function mismaSubcategoria(a: string, b: string) {
  return normalizar(a) === normalizar(b);
}

/** Las creadas a mano más las que ya usan los productos, con cuántos productos tiene cada una. */
export async function obtenerSubcategorias(
  rol: Rol,
  categoria: Categoria,
): Promise<Subcategoria[]> {
  exigirCategoria(rol, categoria);
  const a = almacen();
  const nombres: string[] = [];
  const agregar = (n?: string) => {
    if (n && !nombres.some((x) => mismaSubcategoria(x, n))) nombres.push(n);
  };
  a.subcategorias[categoria].forEach(agregar);
  a.productos.filter((p) => p.categoria === categoria).forEach((p) => agregar(p.subcategoria));
  return nombres
    .map((nombre) => ({
      nombre,
      productos: a.productos.filter(
        (p) =>
          p.categoria === categoria && p.subcategoria && mismaSubcategoria(p.subcategoria, nombre),
      ).length,
    }))
    .sort((x, y) => x.nombre.localeCompare(y.nombre, "es"));
}

/**
 * Crear, renombrar (o unir, si el nombre nuevo ya existe) y eliminar subcategorías.
 * Renombrar actualiza todos los productos; eliminar solo se permite sin productos.
 */
export async function administrarSubcategoria(
  rol: Rol,
  datos: SubcategoriaInput,
): Promise<{ productosMovidos: number }> {
  exigirCategoria(rol, datos.categoria);
  const a = almacen();
  const lista = a.subcategorias[datos.categoria];
  const existentes = await obtenerSubcategorias(rol, datos.categoria);
  const buscar = (n: string) => existentes.find((x) => mismaSubcategoria(x.nombre, n));

  if (datos.accion === "crear") {
    const ya = buscar(datos.nombre);
    if (ya) throw new ReglaNegocioError(`Ya existe "${ya.nombre}"`);
    lista.push(datos.nombre);
    return { productosMovidos: 0 };
  }

  const origen = buscar(datos.accion === "renombrar" ? datos.de : datos.nombre);
  if (!origen) throw new ReglaNegocioError("Esa subcategoría ya no existe");
  const quitarDeLista = () => {
    a.subcategorias[datos.categoria] = a.subcategorias[datos.categoria].filter(
      (n) => !mismaSubcategoria(n, origen.nombre),
    );
  };

  if (datos.accion === "eliminar") {
    if (origen.productos > 0) {
      throw new ReglaNegocioError(
        `"${origen.nombre}" tiene ${origen.productos} productos: muévelos o únela con otra primero`,
      );
    }
    quitarDeLista();
    return { productosMovidos: 0 };
  }

  // Renombrar: si el destino ya existe se unen y se usa su nombre tal como está escrito.
  const destino = buscar(datos.a);
  const nombreFinal =
    destino && !mismaSubcategoria(destino.nombre, origen.nombre) ? destino.nombre : datos.a;
  let movidos = 0;
  for (const p of a.productos) {
    if (
      p.categoria === datos.categoria &&
      p.subcategoria &&
      mismaSubcategoria(p.subcategoria, origen.nombre)
    ) {
      p.subcategoria = nombreFinal;
      movidos++;
    }
  }
  quitarDeLista();
  if (!a.subcategorias[datos.categoria].some((n) => mismaSubcategoria(n, nombreFinal))) {
    a.subcategorias[datos.categoria].push(nombreFinal);
  }
  return { productosMovidos: movidos };
}

/** Foto de un producto: la ve cualquier usuario con sesión (el empleado la usa al vender). */
export async function obtenerImagen(id: string) {
  const imagen = almacen().imagenes.get(id);
  if (!imagen) throw new ReglaNegocioError("La imagen no existe");
  return imagen;
}

export async function obtenerModulosTramite(): Promise<ModuloTramite[]> {
  return [...almacen().modulosTramite].sort((a, b) => a.orden - b.orden);
}

/** Catálogo que ve el empleado: solo los trámites activos. */
export async function obtenerTramites(): Promise<Tramite[]> {
  return almacen().tramites.filter(tramiteActivo);
}

// ─── Catálogo de trámites (Paola) ────────────────────────────

/** Solo Paola administra el catálogo de trámites (Oscar tiene servicios técnicos). */
function exigirPaola(rol: Rol) {
  if (rol !== "paola") throw new SinPermisoError();
}

/** Catálogo completo para Paola: activos e inactivos, con sus cambios de precio. */
export async function obtenerTramitesAdmin(rol: Rol): Promise<TramiteAdmin[]> {
  exigirPaola(rol);
  const a = almacen();
  return a.tramites.map((t) => ({
    ...t,
    cambios: a.cambiosPrecioTramite
      .filter((c) => c.tramiteId === t.id)
      .sort((x, y) => y.fecha.localeCompare(x.fecha)),
  }));
}

function validarTramite(datos: TramiteInput, excepto?: string) {
  const a = almacen();
  if (!a.modulosTramite.some((m) => m.id === datos.moduloId)) {
    throw new ReglaNegocioError("Ese módulo ya no existe");
  }
  const repetido = a.tramites.find(
    (t) =>
      t.id !== excepto &&
      t.moduloId === datos.moduloId &&
      normalizar(t.nombre) === normalizar(datos.nombre),
  );
  if (repetido) throw new ReglaNegocioError(`Ya existe "${repetido.nombre}" en ese módulo`);
}

export async function crearTramite(rol: Rol, datos: TramiteInput): Promise<Tramite> {
  exigirPaola(rol);
  validarTramite(datos);
  const tramite: Tramite = {
    id: `tr-${crypto.randomUUID()}`,
    moduloId: datos.moduloId,
    nombre: datos.nombre,
    requisitos: datos.requisitos,
    precio: precioDesdeFormulario(datos),
    ...(datos.tarjetaSat && { tarjetaSat: true }),
  };
  almacen().tramites.push(tramite);
  return tramite;
}

/** Editar: si el precio cambió, queda guardado quién lo cambió y de cuánto a cuánto. */
export async function editarTramite(
  rol: Rol,
  id: string,
  datos: TramiteInput,
  usuario: string,
  ahora = new Date(),
): Promise<Tramite> {
  exigirPaola(rol);
  const a = almacen();
  const tramite = a.tramites.find((t) => t.id === id);
  if (!tramite) throw new ReglaNegocioError("Ese trámite ya no existe");
  validarTramite(datos, id);
  const precio = precioDesdeFormulario(datos);
  if (!mismoPrecio(tramite.precio, precio)) {
    a.cambiosPrecioTramite.push({
      tramiteId: id,
      fecha: ahora.toISOString(),
      por: usuario,
      antes: tramite.precio,
      ahora: precio,
    });
  }
  Object.assign(tramite, {
    moduloId: datos.moduloId,
    nombre: datos.nombre,
    requisitos: datos.requisitos,
    precio,
    tarjetaSat: datos.tarjetaSat || undefined,
  });
  return tramite;
}

/** Desactivar (ya no le sale al empleado) o reactivar. Nunca se borra. */
export async function cambiarActivoTramite(rol: Rol, id: string, activo: boolean) {
  exigirPaola(rol);
  const tramite = almacen().tramites.find((t) => t.id === id);
  if (!tramite) throw new ReglaNegocioError("Ese trámite ya no existe");
  tramite.activo = activo;
}

function moduloExistente(id: string): ModuloTramite {
  const m = almacen().modulosTramite.find((x) => x.id === id);
  if (!m) throw new ReglaNegocioError("Ese módulo ya no existe");
  return m;
}

function nombreModuloLibre(nombre: string, excepto?: string) {
  const repetido = almacen().modulosTramite.find(
    (m) => m.id !== excepto && normalizar(m.nombre) === normalizar(nombre),
  );
  if (repetido) throw new ReglaNegocioError(`Ya existe el módulo "${repetido.nombre}"`);
}

/** Nuevo módulo: queda como última pestaña. */
export async function crearModuloTramite(rol: Rol, nombre: string): Promise<ModuloTramite> {
  exigirPaola(rol);
  nombreModuloLibre(nombre);
  const a = almacen();
  const modulo: ModuloTramite = {
    id: idModulo(
      nombre,
      a.modulosTramite.map((m) => m.id),
    ),
    nombre,
    orden: Math.max(0, ...a.modulosTramite.map((m) => m.orden)) + 1,
  };
  a.modulosTramite.push(modulo);
  return modulo;
}

export async function renombrarModuloTramite(rol: Rol, id: string, nombre: string) {
  exigirPaola(rol);
  const m = moduloExistente(id);
  nombreModuloLibre(nombre, id);
  m.nombre = nombre;
}

/** Cambiar el orden de las pestañas: se intercambia con el de al lado. */
export async function moverModuloTramite(rol: Rol, id: string, hacia: "izquierda" | "derecha") {
  exigirPaola(rol);
  moduloExistente(id);
  const orden = [...almacen().modulosTramite].sort((x, y) => x.orden - y.orden);
  const i = orden.findIndex((m) => m.id === id);
  const j = hacia === "izquierda" ? i - 1 : i + 1;
  if (j < 0 || j >= orden.length) return;
  [orden[i], orden[j]] = [orden[j]!, orden[i]!];
  orden.forEach((m, k) => (m.orden = k + 1));
}

/** Eliminar un módulo: solo si ya no tiene trámites (ni desactivados). */
export async function eliminarModuloTramite(rol: Rol, id: string) {
  exigirPaola(rol);
  moduloExistente(id);
  const a = almacen();
  const n = a.tramites.filter((t) => t.moduloId === id).length;
  if (n > 0) {
    throw new ReglaNegocioError(
      `Tiene ${n} ${n === 1 ? "trámite" : "trámites"}: pásalos a otro módulo antes de eliminarlo`,
    );
  }
  if (a.modulosTramite.length === 1) throw new ReglaNegocioError("Debe quedar al menos un módulo");
  a.modulosTramite = a.modulosTramite.filter((m) => m.id !== id);
}

/**
 * Catálogo de servicios técnicos que ve el empleado: solo los activos. Paola no tiene acceso
 * (sección 10.3); Oscar administra el catálogo completo en api-servicios.
 */
export async function obtenerServicios(rol: Rol): Promise<ServicioTecnico[]> {
  if (rol === "paola") throw new SinPermisoError();
  return almacen().servicios.filter(servicioActivo);
}

/**
 * Trámites y servicios en proceso.
 * Empleado: todos (para Seguimiento). Paola: solo trámites. Oscar: solo servicios.
 */
export async function obtenerProcesos(rol: Rol): Promise<EnProceso[]> {
  // Los entregados ya no se muestran en ninguna lista (se conservan para reportes).
  const activos = almacen()
    .procesos.filter((p) => p.estado !== "entregado")
    .sort((a, b) => b.fechaIngreso.localeCompare(a.fechaIngreso));
  const lista = rol === "empleado" ? activos : activos.filter((p) => p.responsable === rol);
  return lista.map(conTarjeta);
}

/** Marca los trámites cuyo catálogo pide tarjeta SAT (copia: no toca lo guardado). */
function conTarjeta(p: EnProceso): EnProceso {
  return p.tipo === "tramite" && lleva(p) ? { ...p, llevaTarjetaSat: true } : p;
}

const lleva = (p: TramiteEnProceso) =>
  !!almacen().tramites.find((t) => t.id === p.tramiteId)?.tarjetaSat;

/**
 * Paola llena la tarjeta SAT (solo en trámites que la llevan). Se puede corregir mientras
 * el trámite no se haya entregado.
 */
export async function guardarTarjetaSat(
  rol: Rol,
  id: string,
  datos: TarjetaSatInput,
  usuario: string,
  ahora = new Date(),
): Promise<TarjetaSat> {
  const proceso = procesoPropio(rol, id);
  if (proceso.tipo !== "tramite" || !lleva(proceso)) {
    throw new ReglaNegocioError("Este trámite no lleva tarjeta SAT");
  }
  proceso.tarjetaSat = { ...datos, fecha: ahora.toISOString(), por: usuario };
  return proceso.tarjetaSat;
}

/** Paola borra los datos de la tarjeta cuando ya no se usan (también después de entregar). */
export async function borrarTarjetaSat(rol: Rol, id: string): Promise<void> {
  exigirPaola(rol);
  const proceso = almacen().procesos.find((p) => p.id === id && p.tipo === "tramite");
  if (!proceso) throw new ReglaNegocioError("Ese trámite ya no existe");
  delete (proceso as TramiteEnProceso).tarjetaSat;
}

/**
 * Bandeja de entradas: Paola recibe las de trámite y Oscar las de servicio.
 * Solo las que faltan por atender: las pasadas a En proceso o descartadas ya no aparecen.
 */
export async function obtenerEntradas(rol: Rol): Promise<Entrada[]> {
  const tipo = tipoDeResponsable(rol);
  return almacen()
    .entradas.filter((e) => e.tipo === tipo && !e.convertidaEn && !e.descartada)
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
}

/** Paola atiende trámites y Oscar servicios; el Empleado no administra ninguno. */
function tipoDeResponsable(rol: Rol): "tramite" | "servicio" {
  if (rol === "paola") return "tramite";
  if (rol === "oscar") return "servicio";
  throw new SinPermisoError();
}

// ─── Mutaciones ───────────────────────────────────────────────

/** Quién vende: el usuario para filtrar sus ventas y el nombre para el comprobante. */
export interface Vendedor {
  usuario: string;
  nombre: string;
}

/**
 * Confirma el carrito (sección 8.7). Todo o nada: si una línea falla, no se descuenta nada.
 * Los precios se calculan AQUÍ con los datos del servidor; el navegador solo manda qué y cuánto.
 */
/**
 * Lo que se cobra (sin consumos ni mermas) y lo que costó, para saber hasta dónde llega un vale.
 * Un producto sin costo configurado cuenta como costo 0.
 */
function cobroYCosto(lineas: LineaCarrito[], porId: Map<string, Producto>) {
  const calculado = calcularCarrito(
    lineas,
    new Map([...porId].map(([id, p]) => [id, aVistaEmpleado(p)])),
  );
  const costo = calculado.lineas
    .filter((l) => l.tipo === "venta")
    .reduce(
      (t, l) => t + (costoActual(porId.get(l.productoId), l.presentacion) ?? 0) * l.cantidad,
      0,
    );
  return { calculado, subtotal: calculado.total, costo: centavos(costo) };
}

/**
 * "¿Se puede dar este vale?" antes de confirmar. Solo responde sí o no y el nuevo total: el
 * empleado nunca ve el costo ni la ganancia.
 */
export async function revisarVale(
  lineas: LineaCarrito[],
  monto: number,
): Promise<{ subtotal: number; descuento: number; total: number }> {
  const a = almacen();
  const porId = new Map(a.productos.filter((p) => p.activo).map((p) => [p.id, p]));
  if (lineas.some((l) => !porId.has(l.productoId)))
    throw new ReglaNegocioError("Un producto del carrito ya no existe");
  const { subtotal, costo } = cobroYCosto(lineas, porId);
  const error = validarVale(subtotal, costo, monto);
  if (error) throw new ReglaNegocioError(error);
  return { subtotal, descuento: monto, total: centavos(subtotal - monto) };
}

export async function registrarVenta(
  lineas: LineaCarrito[],
  vendedor: Vendedor,
  ahora = new Date(),
  vale?: ValeDescuento,
): Promise<ResultadoVenta> {
  const a = almacen();
  if (lineas.length === 0) throw new ReglaNegocioError("El carrito está vacío");

  const porId = new Map(a.productos.map((p) => [p.id, p]));
  const nuevosStocks = new Map<string, Producto["stock"]>();

  for (const linea of lineas) {
    const producto = porId.get(linea.productoId);
    if (!producto || !producto.activo)
      throw new ReglaNegocioError("Un producto del carrito ya no existe");
    const error = validarLinea(linea, aVistaEmpleado(producto));
    if (error) throw new ReglaNegocioError(`${producto.nombre}: ${error}`);
    const actual = nuevosStocks.get(producto.id) ?? producto.stock;
    try {
      nuevosStocks.set(producto.id, descontarStock(actual, linea.presentacion, linea.cantidad));
    } catch (e) {
      throw new ReglaNegocioError(`${producto.nombre}: ${(e as Error).message}`);
    }
  }

  const fecha = ahora.toISOString();
  const { calculado, subtotal, costo } = cobroYCosto(lineas, porId);
  if (vale) {
    const error = validarVale(subtotal, costo, vale.monto);
    if (error) throw new ReglaNegocioError(error);
  }
  // El número se aparta aquí, pero el contador solo sube si de verdad hay comprobante (un
  // carrito de solo consumo interno o merma no gasta número).
  const numero = siguienteNumeroComprobante(
    a.contadores.comprobante,
    new Set(a.comprobantes.map((c) => c.numero)),
  );
  const comprobante = generarComprobante(calculado, {
    id: `V-${crypto.randomUUID()}`,
    numero: formatoNumeroComprobante(numero),
    fecha,
    atendio: vendedor.nombre,
    usuario: vendedor.usuario,
  });
  if (comprobante && vale) {
    const partes = repartirVale(
      comprobante.lineas.map((l) => l.subtotal),
      vale.monto,
    );
    comprobante.lineas.forEach((l, i) => {
      if (partes[i]! > 0) l.descuento = partes[i];
    });
    comprobante.subtotal = subtotal;
    comprobante.vale = { monto: vale.monto, autorizo: vale.autorizo, motivo: vale.motivo.trim() };
    comprobante.total = centavos(subtotal - vale.monto);
  }

  // Todo validado: ahora sí se aplica.
  for (const [id, stock] of nuevosStocks) porId.get(id)!.stock = stock;
  // Consumo y merma también salen de los lotes más viejos.
  for (const l of lineas.filter((x) => x.tipo !== "venta")) {
    salidaDeLotes(porId.get(l.productoId)!, l.presentacion, l.cantidad, ahora);
  }
  if (comprobante) {
    a.comprobantes.push(comprobante);
    a.contadores.comprobante = numero;
    // El costo de lo que se vendió (de la compra de la que salió), para que la ganancia del
    // reporte no cambie si después sube el costo.
    a.costosVenta[comprobante.id] = comprobante.lineas.map((l) => {
      const p = porId.get(l.productoId!);
      return p ? salidaDeLotes(p, l.presentacion, l.cantidad, ahora) : undefined;
    });
  }
  lineas
    .filter((l) => l.tipo !== "venta")
    .forEach((l) =>
      a.movimientos.push({
        id: `M-${crypto.randomUUID()}`,
        tipo: l.tipo as "consumo_interno" | "merma",
        productoId: l.productoId,
        presentacion: l.presentacion,
        cantidad: l.cantidad,
        motivo: l.motivo?.trim() || undefined,
        fecha,
        registradoPor: vendedor.nombre,
      }),
    );

  return {
    comprobante,
    consumos: calculado.cantidadConsumos,
    mermas: calculado.cantidadMermas,
    productos: [...nuevosStocks.keys()].map((id) => aVistaEmpleado(porId.get(id)!)),
  };
}

/** "Abrir nuevo paquete" (sección 11.5). Cualquier rol con acceso a ventas. */
/** "Abrir cajas": cualquier rol (Empleado, Paola u Oscar) pasa cajas de bodega al estante. */
export async function abrirPaqueteProducto(
  productoId: string,
  usuario: string,
  cantidad = 1,
  rol?: Rol,
): Promise<ProductoVenta> {
  const a = almacen();
  const producto = a.productos.find((p) => p.id === productoId);
  if (!producto?.fraccionable) throw new ReglaNegocioError("Este producto no se vende por paquete");
  try {
    producto.stock = abrirPaquete(
      producto.stock,
      producto.fraccionable.unidadesPorPaquete,
      cantidad,
    );
  } catch (e) {
    // El Empleado no ve cuántas cajas hay en bodega: mensaje sin números.
    if (rol === "empleado" && e instanceof StockInsuficienteError) {
      const nombre = nombrePaquete(producto);
      throw new ReglaNegocioError(
        `No hay ${concordar("tant", nombre, true)} ${pluralPaquete(nombre).toLowerCase()} ${concordar("cerrad", nombre, true)}, prueba con menos`,
      );
    }
    throw new ReglaNegocioError((e as Error).message);
  }
  a.conversiones.push({
    productoId,
    fecha: new Date().toISOString(),
    registradoPor: usuario,
    ...(cantidad > 1 && { cantidad }),
  });
  return aVistaEmpleado(producto);
}

function limpiarCliente(c: { nombre: string; telefono?: string }) {
  return { nombre: c.nombre.trim(), ...(c.telefono?.trim() && { telefono: c.telefono.trim() }) };
}

/**
 * "Enviar entrada de trámite" (sección 8.9): reemplaza el WhatsApp a Paola.
 * El nombre del trámite se toma del catálogo del servidor, no del navegador.
 */
export async function crearEntradaTramite(
  datos: EntradaTramiteInput,
  enviadaPor: string,
  archivosEntrantes: ArchivoEntrante[] = [],
  ahora = new Date(),
): Promise<EntradaTramite> {
  const tramite = almacen().tramites.find((t) => t.id === datos.tramiteId);
  if (!tramite || !tramiteActivo(tramite)) {
    throw new ReglaNegocioError("Ese trámite ya no está en el catálogo");
  }

  // El anticipo no puede cubrir todo el precio: en ese caso es "Cancelado".
  const precioMax = tramite.precio.montoMax ?? tramite.precio.monto;
  if (datos.pago.estado === "anticipo" && precioMax !== null && datos.pago.anticipo! >= precioMax) {
    throw new ReglaNegocioError("El anticipo cubre todo el precio: marca el pago como Cancelado");
  }

  if (archivosEntrantes.length > MAX_ARCHIVOS) {
    throw new ReglaNegocioError(`Máximo ${MAX_ARCHIVOS} archivos por entrada`);
  }
  const archivos: { meta: ArchivoAdjunto; datos: Uint8Array }[] = archivosEntrantes.map((a) => {
    const nombre = nombreSeguro(a.nombre);
    if (a.datos.byteLength > MAX_BYTES_ARCHIVO)
      throw new ReglaNegocioError(`${nombre}: pesa más de 5 MB`);
    const tipo = detectarTipo(a.datos);
    if (!tipo) throw new ReglaNegocioError(`${nombre}: solo se aceptan PDF, JPG, PNG o WEBP`);
    return {
      meta: { id: `AR-${crypto.randomUUID()}`, nombre, tipo, tamano: a.datos.byteLength },
      datos: a.datos,
    };
  });
  const modulo = almacen().modulosTramite.find((m) => m.id === tramite.moduloId);
  // Solo se aceptan requisitos que el trámite realmente pide.
  const documentos = tramite.requisitos.map((nombre) => ({
    nombre,
    entregado: datos.documentos.some((d) => d.nombre === nombre && d.entregado),
  }));
  const entrada: EntradaTramite = {
    id: `ET-${crypto.randomUUID()}`,
    tipo: "tramite",
    tramiteId: tramite.id,
    tramiteNombre: `${modulo?.nombre ?? "Otros"} · ${tramite.nombre}`,
    cliente: limpiarCliente(datos.cliente),
    documentos,
    pago: datos.pago,
    archivos: archivos.map((a) => a.meta),
    datosCliente: datos.datosCliente?.trim() || undefined,
    notas: datos.notas?.trim() || undefined,
    enviadaPor,
    fecha: ahora.toISOString(),
    leida: false,
  };
  const a = almacen();
  for (const ar of archivos) a.archivos.set(ar.meta.id, ar);
  a.entradas.push(entrada);
  // TODO(backend): notificar a Paola (badge de "Entradas").
  return entrada;
}

/** "Enviar entrada de servicio técnico" (sección 8.10): reemplaza el WhatsApp a Oscar. */
export async function crearEntradaServicio(
  datos: EntradaServicioInput,
  enviadaPor: string,
  ahora = new Date(),
): Promise<EntradaServicio> {
  // El precio sale del catálogo en el servidor: el navegador solo manda qué servicio y opción.
  let servicio: ServicioTecnico | undefined;
  let cobro: EntradaServicio["cobro"];
  if (datos.servicioId) {
    servicio = almacen().servicios.find((s) => s.id === datos.servicioId);
    if (!servicio || !servicioActivo(servicio))
      throw new ReglaNegocioError("Ese servicio ya no se ofrece");
    try {
      cobro = cobroDeServicio(servicio, datos.opcionId);
    } catch (e) {
      throw new ReglaNegocioError((e as Error).message);
    }
  } else if (datos.opcionId) {
    throw new ReglaNegocioError("Elige primero el servicio");
  }
  const entrada: EntradaServicio = {
    id: `ES-${crypto.randomUUID()}`,
    tipo: "servicio",
    servicioId: servicio?.id,
    servicioNombre: servicio?.nombre,
    cobro,
    equipo: datos.equipo,
    marcaModelo: datos.marcaModelo?.trim() || undefined,
    falla: datos.falla.trim(),
    accesorios: datos.accesorios.map((a) => a.trim()).filter(Boolean),
    cliente: limpiarCliente(datos.cliente),
    notas: datos.notas?.trim() || undefined,
    enviadaPor,
    fecha: ahora.toISOString(),
    leida: false,
  };
  almacen().entradas.push(entrada);
  // TODO(backend): notificar a Oscar (badge de "Entradas").
  return entrada;
}

/**
 * Descargar un archivo de una entrada de trámite. Solo Paola: son documentos personales
 * de los clientes (DPI, recibos).
 */
/**
 * Descargar un archivo. Los de entradas y clientes, solo Paola. Los "para entregar" de un
 * trámite o servicio: su responsable y el mostrador (los entrega al cliente).
 */
export async function obtenerArchivo(
  rol: Rol,
  id: string,
): Promise<{ meta: ArchivoAdjunto; datos: Uint8Array }> {
  const a = almacen();
  const deProceso = a.procesos.find((p) => p.archivosEntrega?.some((x) => x.id === id));
  const puede = deProceso ? rol === "empleado" || rol === deProceso.responsable : rol === "paola";
  if (!puede) throw new SinPermisoError();
  const archivo = a.archivos.get(id);
  if (!archivo) throw new ReglaNegocioError("El archivo no existe");
  return archivo;
}

/** Máximo de archivos para entregar por trámite o servicio. */
export const MAX_ARCHIVOS_ENTREGA = 10;

/** Paola (trámites) u Oscar (servicios) suben lo que trabajaron para entregarlo al cliente. */
export async function subirArchivosProceso(
  rol: Rol,
  id: string,
  entrantes: ArchivoEntrante[],
  usuario: string,
  ahora = new Date(),
): Promise<ArchivoEntrega[]> {
  const proceso = procesoPropio(rol, id);
  if (proceso.entrega) throw new ReglaNegocioError("Ese trámite o servicio ya se entregó");
  const actuales = proceso.archivosEntrega ?? [];
  if (actuales.length + entrantes.length > MAX_ARCHIVOS_ENTREGA) {
    throw new ReglaNegocioError(`Máximo ${MAX_ARCHIVOS_ENTREGA} archivos por trámite o servicio`);
  }
  const nuevos = prepararArchivos(entrantes, () => `AR-${crypto.randomUUID()}`);
  const metas = nuevos.map((n) => ({ ...n.meta, subido: ahora.toISOString(), por: usuario }));
  const a = almacen();
  nuevos.forEach((n, i) => a.archivos.set(n.meta.id, { meta: metas[i]!, datos: n.datos }));
  proceso.archivosEntrega = [...actuales, ...metas];
  return metas;
}

export async function quitarArchivoProceso(rol: Rol, id: string, archivoId: string) {
  const proceso = procesoPropio(rol, id);
  const antes = proceso.archivosEntrega ?? [];
  if (!antes.some((x) => x.id === archivoId)) throw new ReglaNegocioError("El archivo no existe");
  proceso.archivosEntrega = antes.filter((x) => x.id !== archivoId);
  almacen().archivos.delete(archivoId);
}

/**
 * El Empleado entrega al cliente un trámite o equipo "Listo para entregar" (sección 8.11).
 * Desde ese momento desaparece de Seguimiento.
 */
export async function marcarEntregado(
  procesoId: string,
  usuario: string,
  ahora = new Date(),
  pago?: EntregaInput,
): Promise<void> {
  const proceso = almacen().procesos.find((p) => p.id === procesoId);
  if (!proceso) throw new ReglaNegocioError("Ese trámite o servicio ya no está en seguimiento");
  if (!puedeCambiarEstado("empleado", proceso, "entregado")) {
    throw new ReglaNegocioError("Solo se puede entregar cuando está Listo para entregar");
  }
  if (pago?.pagaraDespues) fiarProceso(proceso, usuario, pago, ahora);
  proceso.estado = "entregado";
  proceso.entrega = { fecha: ahora.toISOString(), entregadoPor: usuario };
}

/**
 * Pagará después (igual que ProcesoService.fiar del backend): paga una parte (o nada) y lo que
 * falta se carga a su cuenta de Pendientes (la que ya tiene con ese nombre o una nueva).
 */
function fiarProceso(proceso: EnProceso, usuario: string, pago: EntregaInput, ahora: Date) {
  if (!proceso.cobro)
    throw new ReglaNegocioError("Todavía no tiene precio: primero hay que decir cuánto cobrar");
  const falta = porCobrar(proceso.cobro);
  if (falta <= 0) throw new ReglaNegocioError("Ya está pagado completo");
  const paga = pago.pagaAhora ?? 0;
  if (paga >= falta) throw new ReglaNegocioError("Si paga todo ahora, elige Pagó todo");
  const a = almacen();
  const nombre = pago.nuevaCuenta.trim();
  const existente = a.cuentas.find((c) => normalizar(c.nombre) === normalizar(nombre));
  const cuenta = existente ?? {
    id: `CU-${crypto.randomUUID()}`,
    nombre,
    grupo: "individual" as const,
    ...(pago.telefono && { telefono: pago.telefono }),
    creada: ahora.toISOString(),
  };
  if (!existente) a.cuentas.push(cuenta);
  const resto = centavos(falta - paga);
  a.cargos.push({
    id: `CG-${crypto.randomUUID()}`,
    cuentaId: cuenta.id,
    fecha: ahora.toISOString(),
    descripcion: (proceso.tipo === "tramite"
      ? `Trámite: ${proceso.tramiteNombre}`
      : `Servicio: ${[proceso.equipo, proceso.marcaModelo].filter(Boolean).join(" ")}`
    ).slice(0, 150),
    cantidad: 1,
    precioUnitario: resto,
    registradoPor: usuario,
    procesoId: proceso.id,
  });
  proceso.fiado = resto;
}

// ─── Bandeja de entradas y procesos (Paola: trámites, Oscar: servicios) ───

/** Busca una entrada pendiente que le toque a ese rol (si no es suya, no la ve). */
function entradaPendiente(rol: Rol, id: string): Entrada {
  const tipo = tipoDeResponsable(rol);
  const entrada = almacen().entradas.find((e) => e.id === id && e.tipo === tipo);
  if (!entrada) throw new ReglaNegocioError("Esa entrada ya no existe");
  if (entrada.convertidaEn) throw new ReglaNegocioError("Esa entrada ya está En proceso");
  if (entrada.descartada) throw new ReglaNegocioError("Esa entrada ya se descartó");
  return entrada;
}

/** Al abrirla en la bandeja deja de contar como "no leída" (badge del menú). */
export async function marcarEntradaLeida(rol: Rol, id: string): Promise<void> {
  entradaPendiente(rol, id).leida = true;
}

/** Descartar: llegó repetida o el cliente ya no quiso. No se borra, se conserva. */
export async function descartarEntrada(
  rol: Rol,
  id: string,
  usuario: string,
  ahora = new Date(),
): Promise<void> {
  const entrada = entradaPendiente(rol, id);
  entrada.leida = true;
  entrada.descartada = { fecha: ahora.toISOString(), por: usuario };
}

/**
 * "Pasar a En proceso": crea el expediente a partir de la entrada.
 * - Trámite: precio fijo del catálogo y lo que se acordó en mostrador (cancelado / anticipo).
 *   Si el precio es variable o pendiente, Paola lo define después.
 * - Servicio: el cobro que ya calculó el servidor al recibir la entrada (si tenía precio).
 */
export async function convertirEntrada(rol: Rol, id: string): Promise<EnProceso> {
  const entrada = entradaPendiente(rol, id);
  const base = {
    id: `${entrada.tipo === "tramite" ? "TP" : "SP"}-${crypto.randomUUID()}`,
    cliente: entrada.cliente,
    fechaIngreso: entrada.fecha,
    estado: "recibido" as const,
    entradaId: entrada.id,
    notas: entrada.notas
      ? [
          {
            id: `NP-${crypto.randomUUID()}`,
            autor: entrada.enviadaPor,
            fecha: entrada.fecha,
            texto: entrada.notas,
            delMostrador: true,
          },
        ]
      : [],
  };
  let proceso: EnProceso;
  if (entrada.tipo === "tramite") {
    const tramite = almacen().tramites.find((t) => t.id === entrada.tramiteId);
    const precio = tramite ? precioFijo(tramite.precio) : undefined;
    proceso = {
      ...base,
      tipo: "tramite",
      responsable: "paola",
      tramiteId: entrada.tramiteId,
      tramiteNombre: entrada.tramiteNombre,
      pagoEntrada: entrada.pago,
      ...(precio !== undefined && { cobro: cobroConPago(precio, entrada.pago) }),
    } satisfies TramiteEnProceso;
  } else {
    proceso = {
      ...base,
      tipo: "servicio",
      responsable: "oscar",
      equipo: entrada.equipo,
      marcaModelo: entrada.marcaModelo,
      falla: entrada.falla,
      accesorios: entrada.accesorios,
      ...(entrada.cobro && { cobro: entrada.cobro }),
    } satisfies ServicioEnProceso;
  }
  const a = almacen();
  a.procesos.push(proceso);
  entrada.leida = true;
  entrada.convertidaEn = proceso.id;
  return proceso;
}

/** Proceso activo que le toca a ese rol (Paola: trámites, Oscar: servicios). */
function procesoPropio(rol: Rol, id: string): EnProceso {
  const proceso = almacen().procesos.find((p) => p.id === id);
  if (!proceso || proceso.responsable !== rol) {
    throw new ReglaNegocioError("Ese trámite o servicio ya no existe");
  }
  if (proceso.estado === "entregado") throw new ReglaNegocioError("Ya se entregó al cliente");
  return proceso;
}

/** Recibido → En proceso → Listo para entregar (al estar listo, lo ve el mostrador). */
export async function cambiarEstadoProceso(
  rol: Rol,
  id: string,
  nuevo: EstadoProceso,
): Promise<EnProceso> {
  const proceso = procesoPropio(rol, id);
  if (!puedeCambiarEstado(rol, proceso, nuevo)) {
    throw new ReglaNegocioError("No se puede cambiar a ese estado");
  }
  proceso.estado = nuevo;
  // Con esto les llega el aviso a los empleados (campanita).
  if (nuevo === "listo") proceso.listoDesde = new Date().toISOString();
  else delete proceso.listoDesde;
  return proceso;
}

/** Nota visible para el mostrador (ej. "Falta confirmar correo de SAT"). */
export async function agregarNotaProceso(
  rol: Rol,
  id: string,
  autor: string,
  texto: string,
  usuario?: string,
  ahora = new Date(),
): Promise<EnProceso> {
  // El mostrador puede escribir en cualquier trámite o servicio que no se haya entregado.
  const proceso = rol === "empleado" ? procesoDelMostrador(id) : procesoPropio(rol, id);
  proceso.notas.push({
    id: `NP-${crypto.randomUUID()}`,
    autor,
    ...(usuario && { usuario }),
    fecha: ahora.toISOString(),
    texto: texto.trim(),
    ...(rol === "empleado" && { delMostrador: true }),
  });
  return proceso;
}

/** Cada quien corrige SUS notas mientras no se haya entregado; queda marcada como editada. */
export async function editarNotaProceso(
  rol: Rol,
  id: string,
  notaId: string,
  texto: string,
  usuario: string,
  ahora = new Date(),
): Promise<EnProceso> {
  const proceso = rol === "empleado" ? procesoDelMostrador(id) : procesoPropio(rol, id);
  const nota = proceso.notas.find((n) => n.id === notaId);
  if (!nota) throw new ReglaNegocioError("Esa nota ya no existe");
  if (!nota.usuario || nota.usuario !== usuario) throw new SinPermisoError();
  if (nota.texto !== texto.trim()) {
    nota.texto = texto.trim();
    nota.editada = ahora.toISOString();
  }
  return proceso;
}

function procesoDelMostrador(id: string): EnProceso {
  const proceso = almacen().procesos.find((p) => p.id === id && !p.entrega);
  if (!proceso) throw new ReglaNegocioError("Ese trámite o servicio ya no está en proceso");
  return proceso;
}

/**
 * Paola u Oscar dicen cuánto cobrar. Se respeta lo que el cliente ya dejó en mostrador.
 * Si el proceso ya tenía cobro, se conserva el anticipo que tenía.
 */
export async function definirCobro(
  rol: Rol,
  id: string,
  total: number,
  detalle?: string,
): Promise<EnProceso> {
  const proceso = procesoPropio(rol, id);
  const pago =
    proceso.pagoEntrada ??
    (proceso.cobro?.anticipo
      ? { estado: "anticipo" as const, anticipo: proceso.cobro.anticipo }
      : undefined);
  try {
    proceso.cobro = cobroConPago(total, pago, detalle?.trim() || proceso.cobro?.detalle);
  } catch (e) {
    throw new ReglaNegocioError((e as Error).message);
  }
  return proceso;
}

// ─── Historial: entregados y descartados (solo Paola u Oscar) ───

/** Lo ya terminado de Paola (trámites) u Oscar (servicios), hasta que lo vacíen. */
export async function obtenerHistorial(rol: Rol): Promise<Historial> {
  const tipo = tipoDeResponsable(rol);
  const a = almacen();
  return {
    entregados: a.procesos
      .filter((p) => p.tipo === tipo && p.estado === "entregado" && !p.archivado)
      .sort((x, y) => (y.entrega?.fecha ?? "").localeCompare(x.entrega?.fecha ?? "")),
    descartadas: a.entradas
      .filter((e) => e.tipo === tipo && e.descartada && !e.archivado)
      .sort((x, y) => (y.descartada?.fecha ?? "").localeCompare(x.descartada?.fecha ?? "")),
    ultimoVaciado: a.historialVaciado[rol as "paola" | "oscar"],
  };
}

/**
 * "Vaciar historial": quita de la lista todo lo entregado y descartado hasta ahora.
 * No se borra: sigue contando en los reportes mensuales. Se recomienda a fin de mes.
 */
export async function vaciarHistorial(rol: Rol, ahora = new Date()): Promise<{ quitados: number }> {
  const { entregados, descartadas } = await obtenerHistorial(rol);
  const fecha = ahora.toISOString();
  for (const p of entregados) p.archivado = fecha;
  for (const e of descartadas) e.archivado = fecha;
  almacen().historialVaciado[rol as "paola" | "oscar"] = fecha;
  return { quitados: entregados.length + descartadas.length };
}

/** Contadores del menú y la campanita, calculados con los datos actuales. */
export async function obtenerContadores(rol: Rol, usuario?: string): Promise<Contadores> {
  const a = almacen();
  const listos = a.procesos.filter((p) => p.estado === "listo").length;
  if (rol === "empleado") {
    const conSaldo = a.cuentas.filter((c) => saldoDe(c.id) > 0).length;
    return {
      pendientes: conSaldo,
      notificaciones: usuario ? notificacionesSinLeer(rol, usuario) : listos,
    };
  }
  const tipo = rol === "paola" ? "tramite" : "servicio";
  const entradas = a.entradas.filter((e) => e.tipo === tipo && !e.leida).length;
  // Comentarios que todavía no ha abierto (al abrir la bandeja quedan "Vistos").
  const comentarios = a.comentarios.filter((c) => c.para === rol && !c.visto).length;
  return {
    entradas,
    comentarios,
    notificaciones: usuario ? notificacionesSinLeer(rol, usuario) : 0,
    recordatorios: a.recordatorios.filter((r) => r.dueno === rol && tocaRecordatorio(r)).length,
  };
}

// ─── Dashboard del Empleado (pantalla 4) ─────────────────────

/**
 * Lo que ve el Empleado al entrar. Solo SUS ventas de hoy (hora de Guatemala) y sin costos
 * ni ganancias: los totales del negocio son para Paola en Reportes.
 */
export async function obtenerResumenEmpleado(
  usuario: string,
  ahora = new Date(),
): Promise<ResumenEmpleado> {
  const a = almacen();
  const listos = a.procesos
    .filter((p) => p.estado === "listo")
    .sort((x, y) => x.fechaIngreso.localeCompare(y.fechaIngreso));
  const saldos = a.cuentas.map((c) => saldoDe(c.id)).filter((s) => s > 0);
  return {
    ventas: resumenVentasDelDia(a.comprobantes, usuario, ahora),
    listos,
    porCobrar: { total: centavos(saldos.reduce((t, s) => t + s, 0)), cuentas: saldos.length },
    devolucionesHoy: resumenDevolucionesHoy(a.devoluciones, ahora),
  };
}

// ─── Cuentas de pendientes (fiado) ───────────────────────────

/** Pendientes: el Empleado registra; Paola solo lee; Oscar no tiene acceso (sección 17). */
function exigirAccesoPendientes(rol: Rol) {
  if (rol === "oscar") throw new SinPermisoError();
}

function detalleDe(cuenta: CuentaPendiente): DetalleCuenta {
  const a = almacen();
  const cargos = a.cargos
    .filter((c) => c.cuentaId === cuenta.id)
    .sort((x, y) => y.fecha.localeCompare(x.fecha));
  const pagos = a.pagos
    .filter((p) => p.cuentaId === cuenta.id)
    .sort((x, y) => y.fecha.localeCompare(x.fecha));
  return { cuenta, cargos, pagos, ...calcularSaldo(cargos, pagos) };
}

function saldoDe(cuentaId: string) {
  const a = almacen();
  return calcularSaldo(
    a.cargos.filter((c) => c.cuentaId === cuentaId),
    a.pagos.filter((p) => p.cuentaId === cuentaId),
  ).saldo;
}

function buscarCuenta(id: string): CuentaPendiente {
  const cuenta = almacen().cuentas.find((c) => c.id === id);
  if (!cuenta) throw new ReglaNegocioError("Ese cliente ya no existe");
  return cuenta;
}

/** Lista de cuentas: primero las que deben, luego por último movimiento. */
export async function obtenerCuentas(rol: Rol, ahora = new Date()): Promise<ResumenCuenta[]> {
  exigirAccesoPendientes(rol);
  const hoy = diaDeGuatemala(ahora);
  return almacen()
    .cuentas.map((cuenta) => {
      const d = detalleDe(cuenta);
      const fechas = [
        cuenta.creada,
        ...d.cargos.map((c) => c.fecha),
        ...d.pagos.map((p) => p.fecha),
      ];
      const desde = debeDesde(d.cargos, d.pagos);
      return {
        cuenta,
        cargosPendientes: cargosPendientes(d.cargos).length,
        saldo: d.saldo,
        ultimoMovimiento: fechas.sort(porTexto).at(-1)!,
        ...(desde && { diasDebiendo: Math.max(0, diasEntre(diaDeGuatemala(desde), hoy)) }),
      };
    })
    .sort(
      (x, y) =>
        Number(y.saldo > 0) - Number(x.saldo > 0) ||
        y.ultimoMovimiento.localeCompare(x.ultimoMovimiento),
    );
}

/**
 * Resumen de Pendientes para Paola: cuánto hay por cobrar, lo fiado y lo cobrado este mes, y lo
 * último que registraron los empleados. Solo lectura: Paola no registra ni modifica fiados.
 */
export async function obtenerResumenPendientes(
  rol: Rol,
  ahora = new Date(),
): Promise<ResumenPendientes> {
  if (rol !== "paola") throw new SinPermisoError();
  const a = almacen();
  const mes = diaDeGuatemala(ahora).slice(0, 7);
  const delMes = (fecha: string) => diaDeGuatemala(fecha).startsWith(mes);
  const nombre = new Map(a.cuentas.map((c) => [c.id, c.nombre]));
  const saldos = a.cuentas.map((c) => saldoDe(c.id));
  const cargos = a.cargos.filter((c) => nombre.has(c.cuentaId));
  const pagos = a.pagos.filter((p) => nombre.has(p.cuentaId));
  const actividad: ActividadPendiente[] = [
    ...cargos.map((c) => ({
      id: c.id,
      fecha: c.fecha,
      tipo: "cargo" as const,
      cuentaId: c.cuentaId,
      cuenta: nombre.get(c.cuentaId)!,
      por: c.registradoPor,
      detalle: `${c.cantidad} × ${c.descripcion}`,
      monto: totalCargo(c),
    })),
    ...pagos.map((p) => ({
      id: p.id,
      fecha: p.fecha,
      tipo: p.tipo === "abono" ? ("abono" as const) : ("pago" as const),
      cuentaId: p.cuentaId,
      cuenta: nombre.get(p.cuentaId)!,
      por: p.registradoPor,
      ...(p.nota && { detalle: p.nota }),
      monto: p.monto,
    })),
  ]
    .sort((x, y) => y.fecha.localeCompare(x.fecha))
    .slice(0, 12);
  return {
    porCobrar: centavos(saldos.reduce((s, x) => s + x, 0)),
    cuentasConSaldo: saldos.filter((x) => x > 0).length,
    fiadoMes: centavos(
      cargos.filter((c) => delMes(c.fecha)).reduce((s, c) => s + totalCargo(c), 0),
    ),
    cobradoMes: centavos(pagos.filter((p) => delMes(p.fecha)).reduce((s, p) => s + p.monto, 0)),
    actividad,
  };
}

export async function obtenerCuenta(rol: Rol, id: string): Promise<DetalleCuenta | null> {
  exigirAccesoPendientes(rol);
  const cuenta = almacen().cuentas.find((c) => c.id === id);
  return cuenta ? detalleDe(cuenta) : null;
}

function nombreRepetido(nombre: string, grupo: CuentaPendiente["grupo"], excepto?: string) {
  const n = normalizar(nombre);
  return almacen().cuentas.some(
    (c) => c.id !== excepto && c.grupo === grupo && normalizar(c.nombre) === n,
  );
}

/** Nuevo cliente u organización. No permite dos con el mismo nombre (evita cuentas duplicadas). */
export async function crearCuenta(
  datos: CuentaInput,
  ahora = new Date(),
): Promise<CuentaPendiente> {
  if (nombreRepetido(datos.nombre, datos.grupo)) {
    throw new ReglaNegocioError(`Ya existe "${datos.nombre.trim()}". Búscalo en la lista.`);
  }
  const cuenta: CuentaPendiente = {
    id: `CU-${crypto.randomUUID()}`,
    nombre: datos.nombre.trim(),
    grupo: datos.grupo,
    ...(datos.telefono?.trim() && { telefono: datos.telefono.trim() }),
    ...(datos.notas?.trim() && { notas: datos.notas.trim() }),
    creada: ahora.toISOString(),
  };
  almacen().cuentas.push(cuenta);
  return cuenta;
}

/** Editar nombre, teléfono o notas de la cuenta. */
export async function editarCuenta(id: string, datos: CuentaInput): Promise<CuentaPendiente> {
  const cuenta = buscarCuenta(id);
  if (nombreRepetido(datos.nombre, datos.grupo, id)) {
    throw new ReglaNegocioError(`Ya existe "${datos.nombre.trim()}".`);
  }
  cuenta.nombre = datos.nombre.trim();
  cuenta.grupo = datos.grupo;
  cuenta.telefono = datos.telefono?.trim() || undefined;
  cuenta.notas = datos.notas?.trim() || undefined;
  return cuenta;
}

/**
 * Agregar lo que se llevó fiado. De producto: precio del servidor (con mayoreo) y descuenta stock.
 */
/**
 * Corregir un cargo que todavía no se pagó (cualquier empleado). Si es de un producto y cambia la
 * cantidad, el stock se ajusta; el precio sigue siendo el del día en que se lo llevó. Queda guardado quién lo
 * corrigió. El total no puede quedar por debajo de lo que el cliente ya abonó.
 */
export async function editarCargo(
  cuentaId: string,
  cargoId: string,
  datos: EditarCargoInput,
  usuario: string,
  ahora = new Date(),
): Promise<Cargo> {
  const cuenta = buscarCuenta(cuentaId);
  const a = almacen();
  const cargo = a.cargos.find((c) => c.id === cargoId && c.cuentaId === cuenta.id);
  if (!cargo) throw new ReglaNegocioError("Ese cargo ya no existe");
  if (cargo.pagoId) {
    throw new ReglaNegocioError("Ese cargo ya se pagó: ya no se puede editar");
  }
  if ((datos.tipo === "producto") !== Boolean(cargo.productoId)) {
    throw new ReglaNegocioError("El tipo del cargo no coincide");
  }

  let cambio: Partial<Cargo> = {};
  let ajustarStock: (() => void) | undefined;
  if (datos.tipo === "producto") {
    const producto = a.productos.find((p) => p.id === cargo.productoId);
    if (!producto) throw new ReglaNegocioError("Ese producto ya no existe");
    const diferencia = datos.cantidad - cargo.cantidad;
    if (diferencia !== 0) {
      let stock: Producto["stock"];
      try {
        stock =
          diferencia > 0
            ? descontarStock(producto.stock, "unidad", diferencia)
            : sumarAlStock(producto.stock, "unidad", -diferencia);
      } catch (e) {
        throw new ReglaNegocioError(`${producto.nombre}: ${(e as Error).message}`);
      }
      ajustarStock = () => (producto.stock = stock);
    }
    // El precio es el del día en que se lo llevó: al corregir solo se ajusta el stock.
    cambio = { cantidad: datos.cantidad, precioUnitario: cargo.precioUnitario };
  } else {
    cambio = {
      cantidad: datos.cantidad,
      descripcion: datos.descripcion.trim(),
      precioUnitario: datos.precioUnitario,
    };
  }

  // Lo que ya abonó no se puede quedar "de más".
  const otros = a.cargos.filter((c) => c.cuentaId === cuenta.id && c.id !== cargo.id);
  const pagos = a.pagos.filter((p) => p.cuentaId === cuenta.id);
  const nuevoTotal = centavos(
    otros.reduce((s, c) => s + totalCargo(c), 0) +
      totalCargo({ cantidad: cambio.cantidad!, precioUnitario: cambio.precioUnitario! }),
  );
  const pagado = centavos(pagos.reduce((s, p) => s + p.monto, 0));
  if (nuevoTotal < pagado) {
    throw new ReglaNegocioError(
      `Ya pagó ${formatQ(pagado)}: el total de la cuenta no puede quedar en menos de eso`,
    );
  }

  ajustarStock?.();
  const llevadoPor = cuenta.grupo === "organizacion" ? datos.llevadoPor?.trim() : undefined;
  const nota = datos.nota?.trim();
  Object.assign(cargo, cambio, { editado: { por: usuario, fecha: ahora.toISOString() } });
  if (llevadoPor) cargo.llevadoPor = llevadoPor;
  else delete cargo.llevadoPor;
  if (nota) cargo.nota = nota;
  else delete cargo.nota;
  return cargo;
}

export async function agregarCargo(
  cuentaId: string,
  datos: CargoInput,
  usuario: string,
  ahora = new Date(),
): Promise<Cargo> {
  const cuenta = buscarCuenta(cuentaId);
  const a = almacen();
  const base = {
    id: `CA-${crypto.randomUUID()}`,
    cuentaId: cuenta.id,
    fecha: ahora.toISOString(),
    cantidad: datos.cantidad,
    ...(cuenta.grupo === "organizacion" &&
      datos.llevadoPor?.trim() && { llevadoPor: datos.llevadoPor.trim() }),
    ...(datos.nota?.trim() && { nota: datos.nota.trim() }),
    registradoPor: usuario,
  };

  let cargo: Cargo;
  let costoCargo: number | undefined;
  if (datos.tipo === "producto") {
    const producto = a.productos.find((p) => p.id === datos.productoId && p.activo);
    if (!producto) throw new ReglaNegocioError("Ese producto ya no existe");
    let stock: Producto["stock"];
    try {
      stock = descontarStock(producto.stock, "unidad", datos.cantidad);
    } catch (e) {
      throw new ReglaNegocioError(`${producto.nombre}: ${(e as Error).message}`);
    }
    producto.stock = stock;
    costoCargo = salidaDeLotes(producto, "unidad", datos.cantidad, ahora);
    cargo = {
      ...base,
      productoId: producto.id,
      descripcion: producto.nombre,
      precioUnitario: calcularPrecio(producto, "unidad", datos.cantidad).unitario,
    };
  } else {
    cargo = {
      ...base,
      descripcion: datos.descripcion.trim(),
      precioUnitario: datos.precioUnitario,
    };
  }
  a.cargos.push(cargo);
  if (costoCargo !== undefined) a.costosCargo[cargo.id] = costoCargo;
  return cargo;
}

/** "Dejo un abono": baja el saldo. No puede pasar de lo que debe. */
export async function registrarAbono(
  cuentaId: string,
  monto: number,
  nota: string | undefined,
  usuario: string,
  ahora = new Date(),
): Promise<{ pago: PagoCuenta; detalle: DetalleCuenta }> {
  const cuenta = buscarCuenta(cuentaId);
  const saldo = saldoDe(cuentaId);
  if (saldo <= 0) throw new ReglaNegocioError("Esta cuenta no tiene saldo pendiente");
  if (centavos(monto) > saldo) {
    throw new ReglaNegocioError(`El abono no puede ser mayor a lo que debe (${formatQ(saldo)})`);
  }
  const pago: PagoCuenta = {
    id: `PA-${crypto.randomUUID()}`,
    cuentaId,
    fecha: ahora.toISOString(),
    tipo: "abono",
    monto: centavos(monto),
    cargoIds: [],
    ...(nota?.trim() && { nota: nota.trim() }),
    registradoPor: usuario,
    saldoDespues: centavos(saldo - monto),
  };
  almacen().pagos.push(pago);
  return { pago, detalle: detalleDe(cuenta) };
}

/** "Vamos a pagar esto": paga los cargos elegidos y los marca como pagados. */
export async function pagarCargos(
  cuentaId: string,
  cargoIds: string[],
  nota: string | undefined,
  usuario: string,
  ahora = new Date(),
): Promise<{ pago: PagoCuenta; detalle: DetalleCuenta }> {
  const cuenta = buscarCuenta(cuentaId);
  const a = almacen();
  const unicos = [...new Set(cargoIds)];
  const elegidos = unicos.map((id) => a.cargos.find((c) => c.id === id && c.cuentaId === cuentaId));
  if (elegidos.some((c) => !c))
    throw new ReglaNegocioError("Algún cargo no pertenece a esta cuenta");
  if (elegidos.some((c) => c!.pagoId)) throw new ReglaNegocioError("Algún cargo ya estaba pagado");

  const saldo = saldoDe(cuentaId);
  if (saldo <= 0) throw new ReglaNegocioError("Esta cuenta no tiene saldo pendiente");
  const monto = montoPagoCargos(elegidos as Cargo[], saldo);
  const pago: PagoCuenta = {
    id: `PA-${crypto.randomUUID()}`,
    cuentaId,
    fecha: ahora.toISOString(),
    tipo: "cargos",
    monto,
    cargoIds: unicos,
    ...(nota?.trim() && { nota: nota.trim() }),
    registradoPor: usuario,
    saldoDespues: centavos(saldo - monto),
  };
  for (const c of elegidos) c!.pagoId = pago.id;
  a.pagos.push(pago);
  return { pago, detalle: detalleDe(cuenta) };
}

/**
 * Eliminar un cliente que ya no regresa. Solo con saldo Q 0.00:
 * borrar una cuenta que todavía debe sería perder ese dinero.
 */
export async function eliminarCuenta(id: string): Promise<void> {
  buscarCuenta(id);
  if (saldoDe(id) > 0)
    throw new ReglaNegocioError("Solo se puede eliminar un cliente con saldo Q 0.00");
  const a = almacen();
  a.cuentas = a.cuentas.filter((c) => c.id !== id);
  a.cargos = a.cargos.filter((c) => c.cuentaId !== id);
  a.pagos = a.pagos.filter((p) => p.cuentaId !== id);
}
