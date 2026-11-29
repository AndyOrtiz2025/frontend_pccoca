import "server-only";
import { cobradoDeLinea } from "@/lib/reglas/descuento";
import { proximaFecha, toca } from "@/lib/reglas/recordatorios";
import type { Rol } from "@/lib/auth/roles";
import { SinPermisoError } from "@/lib/api";
import { diaDeGuatemala, diaSemanaGuatemala } from "@/lib/fechas";
import { almacen } from "@/lib/mocks/store";
import { centavos } from "@/lib/reglas/dinero";
import { nivelProducto, unidadesDisponibles } from "@/lib/reglas/inventario";
import { CATEGORIAS_DE, type Dueno } from "@/lib/reglas/reportes";
import type { NivelStock } from "@/lib/stock";
import type { Producto } from "@/types/producto";

export interface VentaEmpleado {
  nombre: string;
  total: number;
  ventas: number;
}

export interface ResumenDia {
  /** AAAA-MM-DD */
  dia: string;
  total: number;
  ventas: number;
  /** Unidades vendidas (un paquete cuenta sus unidades). */
  unidades: number;
  porEmpleado: VentaEmpleado[];
  /** Lo más vendido del día. */
  productos: { nombre: string; cantidad: number; total: number }[];
  consumos: { nombre: string; cantidad: number; motivo?: string; registradoPor: string }[];
  mermas: { nombre: string; cantidad: number; motivo?: string; registradoPor: string }[];
  entradas: number;
}

export interface DashboardAdmin {
  dueno: Dueno;
  hoy: { total: number; ventas: number };
  enProceso: { total: number; listos: number };
  entradasSinLeer: number;
  comentariosPorAtender: number;
  stockBajo: {
    productoId: string;
    nombre: string;
    codigo: string;
    unidades: number;
    nivel: NivelStock;
  }[];
  proveedoresHoy: { id: string; nombre: string; telefono?: string }[];
  reclamosPendientes: number;
  /** Recordatorios que ya tocan (lo más viejo primero). */
  recordatorios: { id: string; titulo: string; proxima: string }[];
  resumen: ResumenDia;
}

function exigirDueno(rol: Rol): Dueno {
  if (rol !== "paola" && rol !== "oscar") throw new SinPermisoError();
  return rol;
}

/** Resumen de un día (sección 15.6): solo las líneas de quien lo ve. */
export function resumenDelDia(dueno: Dueno, dia: string): ResumenDia {
  const a = almacen();
  const cats = new Set(CATEGORIAS_DE[dueno]);
  const porId = new Map(a.productos.map((p) => [p.id, p]));
  const porCodigo = new Map(a.productos.map((p) => [p.codigo, p]));
  const mio = (p?: Producto) => !!p && cats.has(p.categoria);
  const delDia = (fecha: string) => diaDeGuatemala(fecha) === dia;

  let total = 0;
  let ventas = 0;
  let unidades = 0;
  const empleados = new Map<string, VentaEmpleado>();
  const productos = new Map<string, { nombre: string; cantidad: number; total: number }>();
  for (const v of a.comprobantes) {
    if (!delDia(v.fecha)) continue;
    let deEsta = 0;
    for (const l of v.lineas) {
      const p = l.productoId ? porId.get(l.productoId) : porCodigo.get(l.codigo);
      if (!mio(p)) continue;
      const cobrado = cobradoDeLinea(l);
      deEsta += cobrado;
      const u =
        l.presentacion === "paquete"
          ? l.cantidad * (p!.fraccionable?.unidadesPorPaquete ?? 1)
          : l.cantidad;
      unidades += u;
      const fila = productos.get(p!.id) ?? { nombre: p!.nombre, cantidad: 0, total: 0 };
      fila.cantidad += u;
      fila.total = centavos(fila.total + cobrado);
      productos.set(p!.id, fila);
    }
    if (deEsta === 0) continue;
    ventas++;
    total += deEsta;
    const e = empleados.get(v.usuario) ?? { nombre: v.atendio, total: 0, ventas: 0 };
    e.total = centavos(e.total + deEsta);
    e.ventas++;
    empleados.set(v.usuario, e);
  }

  const movimientos = (tipo: "consumo_interno" | "merma") =>
    a.movimientos
      .filter((m) => m.tipo === tipo && delDia(m.fecha) && mio(porId.get(m.productoId)))
      .map((m) => ({
        nombre: porId.get(m.productoId)!.nombre,
        cantidad: m.cantidad,
        motivo: m.motivo,
        registradoPor: m.registradoPor,
      }));

  return {
    dia,
    total: centavos(total),
    ventas,
    unidades,
    porEmpleado: [...empleados.values()].sort((x, y) => y.total - x.total),
    productos: [...productos.values()].sort((x, y) => y.cantidad - x.cantidad).slice(0, 5),
    consumos: movimientos("consumo_interno"),
    mermas: movimientos("merma"),
    entradas: a.entradas.filter(
      (e) => e.tipo === (dueno === "paola" ? "tramite" : "servicio") && delDia(e.fecha),
    ).length,
  };
}

/** Dashboard de Paola u Oscar (pantallas 14 y 26). `dia` es el del resumen (por defecto hoy). */
export async function obtenerDashboard(
  rol: Rol,
  dia?: string,
  ahora = new Date(),
): Promise<DashboardAdmin> {
  const dueno = exigirDueno(rol);
  const a = almacen();
  const hoy = diaDeGuatemala(ahora);
  const cats = new Set(CATEGORIAS_DE[dueno]);
  const tipo = dueno === "paola" ? "tramite" : "servicio";
  const resumenHoy = resumenDelDia(dueno, hoy);
  const enProceso = a.procesos.filter((p) => p.tipo === tipo && p.estado !== "entregado");
  const diaSemana = diaSemanaGuatemala(ahora);

  const stockBajo = a.productos
    .filter((p) => p.activo && cats.has(p.categoria))
    .map((p) => ({
      productoId: p.id,
      nombre: p.nombre,
      codigo: p.codigo,
      unidades: unidadesDisponibles(p.stock, p.fraccionable?.unidadesPorPaquete),
      nivel: nivelProducto(p),
    }))
    .filter((p) => p.nivel !== "ok")
    .sort((x, y) => x.unidades - y.unidades);

  return {
    dueno,
    hoy: { total: resumenHoy.total, ventas: resumenHoy.ventas },
    enProceso: {
      total: enProceso.length,
      listos: enProceso.filter((p) => p.estado === "listo").length,
    },
    entradasSinLeer: a.entradas.filter((e) => e.tipo === tipo && !e.leida && !e.descartada).length,
    comentariosPorAtender: a.comentarios.filter((c) => c.para === dueno && !c.entendido).length,
    stockBajo,
    proveedoresHoy: a.proveedores
      .filter(
        (p) => p.activo && p.diasVisita?.includes(diaSemana) && p.surte.some((c) => cats.has(c)),
      )
      .map((p) => ({ id: p.id, nombre: p.nombre, telefono: p.telefono })),
    reclamosPendientes: a.reclamos.filter((r) => {
      const p = a.productos.find((x) => x.id === r.productoId);
      return r.estado === "pendiente" && !!p && cats.has(p.categoria);
    }).length,
    recordatorios: a.recordatorios
      .filter((r) => r.dueno === dueno && toca(r, ahora))
      .map((r) => ({ id: r.id, titulo: r.titulo, proxima: proximaFecha(r) }))
      .sort((x, y) => x.proxima.localeCompare(y.proxima)),
    // Un día futuro o inválido muestra hoy.
    resumen:
      dia && /^\d{4}-\d{2}-\d{2}$/.test(dia) && dia <= hoy ? resumenDelDia(dueno, dia) : resumenHoy,
  };
}
