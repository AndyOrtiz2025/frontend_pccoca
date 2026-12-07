import "server-only";
import type { ArchivoAdjunto, Entrada } from "@/types/entrada";
import type { ClienteFrecuente } from "@/types/cliente";
import type { Comentario, NotaPersonal } from "@/types/comentario";
import type { TokenRestablecer, UsuarioRegistrado } from "@/types/usuario";
import type { Cargo, CuentaPendiente, PagoCuenta } from "@/types/pendiente";
import type { EnProceso } from "@/types/proceso";
import type { Categoria, Producto } from "@/types/producto";
import type { Devolucion } from "@/types/devolucion";
import type { Pedido } from "@/types/pedido";
import type {
  CambioPrecioServicio,
  CambioPrecioTramite,
  ModuloTramite,
  Tramite,
} from "@/types/tramite";
import type { ServicioTecnico } from "@/types/servicio";
import { SERVICIOS_DEMO } from "./servicios";
import type { Compra, Proveedor, Reclamo } from "@/types/proveedor";
import type { Comprobante, TipoMovimiento } from "@/types/movimiento";
import type { Recordatorio } from "@/types/recordatorio";
import { CLIENTES_DEMO } from "./clientes";
import { RECORDATORIOS_DEMO } from "./recordatorios";
import { USUARIOS_DEMO } from "./usuarios";
import { COMENTARIOS_DEMO, NOTAS_DEMO } from "./comentarios";
import { CARGOS_DEMO, CUENTAS_DEMO, PAGOS_DEMO } from "./pendientes";
import { ENTRADAS_DEMO, PROCESOS_DEMO } from "./procesos";
import { PRODUCTOS_DEMO } from "./productos";
import { COMPRAS_DEMO, PEDIDOS_DEMO, PROVEEDORES_DEMO, RECLAMOS_DEMO } from "./proveedores";
import { MODULOS_TRAMITE_DEMO, TRAMITES_DEMO } from "./tramites";
import { formatoNumeroComprobante } from "@/lib/comprobante";
import { ventasDemo, ventasHistorialDemo, type VentaDemo } from "./ventas";
import type { GastosMes } from "@/types/reporte";
import type { CuadreGuardado } from "@/types/caja";
import type { ExternoDelDia } from "@/lib/reglas/caja";

/** Movimiento que no es venta: consumo interno o merma (secciones 11.4 y 11.7). */
export interface MovimientoRegistrado {
  id: string;
  tipo: Exclude<TipoMovimiento, "venta">;
  productoId: string;
  presentacion: "unidad" | "paquete";
  cantidad: number;
  motivo?: string;
  fecha: string;
  registradoPor: string;
}

/** Registro de "Abrir nuevo paquete" (sección 11.5: trazabilidad de conversión de stock). */
export interface ConversionRegistrada {
  productoId: string;
  fecha: string;
  registradoPor: string;
  /** Cajas abiertas juntas (si falta, 1). */
  cantidad?: number;
}

interface Almacen {
  productos: Producto[];
  proveedores: Proveedor[];
  compras: Compra[];
  reclamos: Reclamo[];
  pedidos: Pedido[];
  devoluciones: Devolucion[];
  modulosTramite: ModuloTramite[];
  tramites: Tramite[];
  cambiosPrecioTramite: CambioPrecioTramite[];
  /** Catálogo de servicios técnicos de Oscar. */
  servicios: ServicioTecnico[];
  cambiosPrecioServicio: CambioPrecioServicio[];
  comprobantes: Comprobante[];
  /**
   * Último número que se dio a cada tipo de documento (como `document_counters` del backend).
   * El de comprobante sube con cada venta que genera comprobante; el de devolución, con cada
   * devolución registrada.
   */
  contadores: { comprobante: number; devolucion: number };
  movimientos: MovimientoRegistrado[];
  conversiones: ConversionRegistrada[];
  entradas: Entrada[];
  procesos: EnProceso[];
  cuentas: CuentaPendiente[];
  cargos: Cargo[];
  pagos: PagoCuenta[];
  /** Clientes frecuentes de trámites (solo Paola). */
  clientes: ClienteFrecuente[];
  comentarios: Comentario[];
  /** Block de notas de Paola y de Oscar. */
  notas: NotaPersonal[];
  /** Recordatorios de Paola y de Oscar (cada quien los suyos). */
  recordatorios: Recordatorio[];
  /**
   * Costo por unidad de cada línea vendida, guardado el día de la venta (por comprobante).
   * Va aparte del comprobante porque el comprobante lo ve el Empleado y él nunca ve costos.
   */
  costosVenta: Record<string, (number | undefined)[]>;
  /** Igual para los cargos de pendientes (el Empleado ve los cargos). */
  costosCargo: Record<string, number>;
  /** Gastos del mes de Paola y de Oscar (reportes, sección 15.2). */
  gastos: GastosMes[];
  /** Avisos de la campanita que cada usuario ya leyó (por usuario). */
  /** Por usuario: id del aviso → cuándo lo leyó (las leídas se borran solas a los 15 días). */
  notificacionesLeidas: Record<string, Record<string, string>>;
  /** Por usuario: id del aviso → cuándo lo eliminó (ya no vuelve a salir). */
  notificacionesEliminadas: Record<string, Record<string, string>>;
  /** Desde cuándo está agotado cada producto (para avisar una sola vez). */
  agotadoDesde: Record<string, string>;
  /**
   * Avisos de cajas en bodega, por producto: "abrir" (el estante está en rojo y hay cajas
   * cerradas) o "pedir" (ya no hay cajas en bodega). Clave `${tipo}:${productoId}` → desde cuándo.
   */
  avisosCaja: Record<string, string>;
  /** Cuadre de caja de Paola: lo que entró por fuera del sistema y lo que contó cada día. */
  caja: { externos: ExternoDelDia[]; cuadres: Record<string, CuadreGuardado> };
  /** Precios programados que ya entraron solos (para avisar a Paola u Oscar). */
  preciosAplicados: {
    productoId: string;
    precio?: number;
    precioPaquete?: number;
    fecha: string;
  }[];
  /** Cuentas para entrar (Oscar crea y elimina empleados). */
  usuarios: UsuarioRegistrado[];
  /** Usuarios de empleados eliminados: no se vuelven a usar para no mezclar su historial. */
  usuariosEliminados: string[];
  /** Enlaces de "Olvidé mi contraseña" (Paola y Oscar). */
  tokensRestablecer: TokenRestablecer[];
  /** Contenido de los archivos subidos, por id. */
  archivos: Map<string, { meta: ArchivoAdjunto; datos: Uint8Array }>;
  /**
   * Fotos de productos. Separadas de `archivos` a propósito: las ve cualquier usuario con sesión,
   * mientras que los archivos de trámites (DPI, recibos) solo los ve Paola.
   */
  imagenes: Map<string, { tipo: "image/jpeg" | "image/png" | "image/webp"; datos: Uint8Array }>;
  /** Subcategorías creadas a mano (pueden no tener productos todavía), por categoría. */
  subcategorias: Record<Categoria, string[]>;
  /** Última vez que Paola u Oscar vaciaron su historial (entregados y descartados). */
  historialVaciado: Partial<Record<"paola" | "oscar", string>>;
  /**
   * Operaciones ya registradas por su Idempotency-Key ("venta:<clave>"): si la misma llega otra vez
   * (doble clic, reintento por mal internet) se devuelve el mismo resultado sin registrar de nuevo.
   */
  idempotencia: Map<string, { huella: string; resultado: Promise<unknown>; fecha: number }>;
}

/**
 * Almacén EN MEMORIA mientras no hay backend: las ventas se pierden al reiniciar `npm run dev`.
 * Se guarda en globalThis para que la recarga en caliente de Next.js no lo reinicie a cada cambio.
 * TODO(backend): se elimina; las mutaciones van a POST /api/... del backend.
 */
const g = globalThis as unknown as { __pccocaAlmacen?: Almacen };

/** Las ventas de prueba reciben su número en orden de fecha: la más antigua es la 000001. */
function numerarVentas(ventas: VentaDemo[]): Comprobante[] {
  return [...ventas]
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map((v, i) => ({ ...v, numero: formatoNumeroComprobante(i + 1) }));
}

export function almacen(): Almacen {
  if (g.__pccocaAlmacen) return g.__pccocaAlmacen;
  const comprobantes = numerarVentas([...ventasHistorialDemo(), ...ventasDemo()]);
  g.__pccocaAlmacen = {
    productos: structuredClone(PRODUCTOS_DEMO),
    proveedores: structuredClone(PROVEEDORES_DEMO),
    compras: structuredClone(COMPRAS_DEMO),
    reclamos: structuredClone(RECLAMOS_DEMO),
    pedidos: structuredClone(PEDIDOS_DEMO),
    devoluciones: [],
    modulosTramite: structuredClone(MODULOS_TRAMITE_DEMO),
    tramites: structuredClone(TRAMITES_DEMO),
    cambiosPrecioTramite: [],
    servicios: structuredClone(SERVICIOS_DEMO),
    cambiosPrecioServicio: [],
    comprobantes,
    contadores: { comprobante: comprobantes.length, devolucion: 0 },
    movimientos: movimientosDemo(),
    conversiones: [],
    entradas: structuredClone(ENTRADAS_DEMO),
    procesos: structuredClone(PROCESOS_DEMO),
    cuentas: structuredClone(CUENTAS_DEMO),
    cargos: structuredClone(CARGOS_DEMO),
    pagos: structuredClone(PAGOS_DEMO),
    clientes: structuredClone(CLIENTES_DEMO),
    comentarios: structuredClone(COMENTARIOS_DEMO),
    notas: structuredClone(NOTAS_DEMO),
    recordatorios: structuredClone(RECORDATORIOS_DEMO),
    costosVenta: {},
    costosCargo: {},
    gastos: [],
    notificacionesLeidas: {},
    notificacionesEliminadas: {},
    agotadoDesde: {},
    avisosCaja: {},
    caja: { externos: [], cuadres: {} },
    preciosAplicados: [],
    usuarios: structuredClone(USUARIOS_DEMO),
    usuariosEliminados: [],
    tokensRestablecer: [],
    archivos: archivosDemo(),
    historialVaciado: {},
    idempotencia: new Map(),
    imagenes: new Map(),
    subcategorias: { libreria: [], tecnologia: [], varios: [] },
  };
  return g.__pccocaAlmacen;
}

/** Solo para pruebas: vuelve a los datos iniciales. */
export function reiniciarAlmacen() {
  g.__pccocaAlmacen = undefined;
}

/** PDF mínimo de prueba para el DPI escaneado de la entrada en-1 (bandeja de Paola). */
function archivosDemo(): Almacen["archivos"] {
  const texto = [
    "%PDF-1.4",
    "1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj",
    "2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj",
    "3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 180]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj",
    "4 0 obj<</Length 58>>stream",
    "BT /F1 16 Tf 40 90 Td (DPI de prueba - Ana Ramirez) Tj ET",
    "endstream endobj",
    "5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj",
    "trailer<</Root 1 0 R>>",
    "%%EOF",
  ].join("\n");
  const datos = new TextEncoder().encode(texto);
  return new Map([
    [
      "AR-demo-dpi",
      {
        meta: {
          id: "AR-demo-dpi",
          nombre: "DPI-Ana-Ramirez.pdf",
          tipo: "application/pdf",
          tamano: datos.byteLength,
        },
        datos,
      },
    ],
  ]);
}

/** Un consumo interno y una merma de hace unos días (para los reportes). */
function movimientosDemo(ahora = new Date()): MovimientoRegistrado[] {
  const hace = (dias: number) => new Date(ahora.getTime() - dias * 86_400_000).toISOString();
  return [
    {
      id: "M-demo-1",
      tipo: "consumo_interno",
      productoId: "p-lib-0021",
      presentacion: "unidad",
      cantidad: 1,
      motivo: "Impresiones del negocio",
      fecha: hace(5),
      registradoPor: "Carlos",
    },
    {
      id: "M-demo-2",
      tipo: "merma",
      productoId: "p-lib-0046",
      presentacion: "unidad",
      cantidad: 2,
      motivo: "Humedad",
      fecha: hace(7),
      registradoPor: "Paola",
    },
  ];
}
