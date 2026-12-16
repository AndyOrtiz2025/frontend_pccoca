import "server-only";
import { resumenDevolucionesHoy } from "@/lib/reglas/devoluciones";
import { cobradoDeLinea } from "@/lib/reglas/descuento";
import { proximaFecha, toca } from "@/lib/reglas/recordatorios";
import type { Rol } from "@/lib/auth/roles";
import { diaDeGuatemala, diaSemanaGuatemala } from "@/lib/fechas";
import { almacen } from "@/lib/mocks/store";
import { centavos } from "@/lib/reglas/dinero";
import { cajasEnBodega, nivelProducto, unidadesALaVenta, vendeCaja } from "@/lib/reglas/inventario";
import { nombrePaquete, pluralPaquete } from "@/lib/presentacion";
import { CATEGORIAS_DE } from "@/lib/reglas/reportes";
import { calcularSaldo } from "@/lib/reglas/cuentas";
import { estadoPedido } from "@/lib/reglas/pedidos";
import type { Producto } from "@/types/producto";
import type { Dueno } from "@/types/reporte";
import type { DashboardAdmin, ResumenDia, VentaEmpleado } from "@/types/dashboard";
import { SinPermisoError } from "@/lib/errores";

function exigirDueno(rol: Rol): Dueno {
  if (rol !== "paola" && rol !== "oscar") throw new SinPermisoError();
  return rol;
}

/** Los 10 productos (suyos) más vendidos del mes de `dia`, por unidades. */
/** Los 10 productos (suyos) más vendidos desde que se usa el sistema, por unidades. */
export function topDeSiempre(dueno: Dueno): DashboardAdmin["topProductos"] {
  const a = almacen();
  const cats = new Set(CATEGORIAS_DE[dueno]);
  const porId = new Map(a.productos.map((p) => [p.id, p]));
  const porCodigo = new Map(a.productos.map((p) => [p.codigo, p]));
  const top = new Map<string, { nombre: string; cantidad: number; total: number }>();
  for (const v of a.comprobantes) {
    for (const l of v.lineas) {
      const p = l.productoId ? porId.get(l.productoId) : porCodigo.get(l.codigo);
      if (!p || !cats.has(p.categoria)) continue;
      const u =
        l.presentacion === "paquete"
          ? l.cantidad * (p.fraccionable?.unidadesPorPaquete ?? 1)
          : l.cantidad;
      const fila = top.get(p.id) ?? { nombre: p.nombre, cantidad: 0, total: 0 };
      fila.cantidad += u;
      fila.total = centavos(fila.total + cobradoDeLinea(l));
      top.set(p.id, fila);
    }
  }
  return [...top.values()]
    .sort((x, y) => y.cantidad - x.cantidad || y.total - x.total)
    .slice(0, 10);
}

const sumarDias = (dia: string, n: number) => {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** Ventas (líneas propias) de los últimos 7 días y productos sin venderse en 30. */
export function ultimos30(
  dueno: Dueno,
  hoy: string,
): Pick<DashboardAdmin, "ventasSemana" | "sinMovimiento"> {
  const a = almacen();
  const cats = new Set(CATEGORIAS_DE[dueno]);
  const porId = new Map(a.productos.map((p) => [p.id, p]));
  const porCodigo = new Map(a.productos.map((p) => [p.codigo, p]));
  const desde = sumarDias(hoy, -29);
  const semana = new Map(Array.from({ length: 7 }, (_, i) => [sumarDias(hoy, i - 6), 0]));
  const vendidos = new Set<string>();
  for (const v of a.comprobantes) {
    const dia = diaDeGuatemala(v.fecha);
    if (dia < desde || dia > hoy) continue;
    for (const l of v.lineas) {
      const p = l.productoId ? porId.get(l.productoId) : porCodigo.get(l.codigo);
      if (!p || !cats.has(p.categoria)) continue;
      vendidos.add(p.id);
      const antes = semana.get(dia);
      if (antes !== undefined) semana.set(dia, centavos(antes + cobradoDeLinea(l)));
    }
  }
  const quietos = a.productos
    .filter((p) => p.activo && cats.has(p.categoria) && !vendidos.has(p.id))
    .sort((x, y) => unidadesALaVenta(y) - unidadesALaVenta(x) || x.nombre.localeCompare(y.nombre));
  return {
    ventasSemana: [...semana].map(([dia, total]) => ({ dia, total })),
    sinMovimiento: {
      total: quietos.length,
      productos: quietos.slice(0, 6).map((p) => ({
        id: p.id,
        nombre: p.nombre,
        codigo: p.codigo,
        stock: unidadesALaVenta(p),
      })),
    },
  };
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
    entregados: a.procesos
      .filter((p) => p.responsable === dueno && p.entrega && delDia(p.entrega.fecha))
      .sort((x, y) => x.entrega!.fecha.localeCompare(y.entrega!.fecha))
      .map((p) => ({
        id: p.id,
        cliente: p.cliente.nombre,
        nombre:
          p.tipo === "tramite"
            ? p.tramiteNombre
            : [p.equipo, p.marcaModelo].filter(Boolean).join(" ") || "Servicio técnico",
        cobrado: centavos((p.cobro?.total ?? 0) - (p.fiado ?? 0)),
        entregadoPor: p.entrega!.entregadoPor,
        fecha: p.entrega!.fecha,
        ...(p.fiado && { fiado: p.fiado }),
      })),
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
      unidades: unidadesALaVenta(p),
      nivel: nivelProducto(p),
      ...(p.fraccionable &&
        !vendeCaja(p) && {
          bodega: {
            cajas: cajasEnBodega(p),
            nombre: pluralPaquete(nombrePaquete(p)).toLowerCase(),
          },
        }),
    }))
    .filter((p) => p.nivel === "critico")
    .sort((x, y) => x.unidades - y.unidades);

  const resumenAyer = resumenDelDia(dueno, diaDeGuatemala(new Date(ahora.getTime() - 86_400_000)));
  const hace7Dias = new Date(ahora.getTime() - 7 * 86_400_000).toISOString();
  const saldos = a.cuentas
    .map(
      (c) =>
        calcularSaldo(
          a.cargos.filter((x) => x.cuentaId === c.id),
          a.pagos.filter((x) => x.cuentaId === c.id),
        ).saldo,
    )
    .filter((s) => s > 0);

  return {
    dueno,
    hoy: { total: resumenHoy.total, ventas: resumenHoy.ventas },
    ayer: { total: resumenAyer.total, ventas: resumenAyer.ventas },
    pedidosPorRecibir: a.pedidos.filter(
      (p) => p.admin === dueno && ["pendiente", "parcial"].includes(estadoPedido(p)),
    ).length,
    atrasados: enProceso.filter((p) => p.estado !== "listo" && p.fechaIngreso < hace7Dias).length,
    topProductos: topDeSiempre(dueno),
    ...ultimos30(dueno, hoy),
    ...(dueno === "paola" && {
      porCobrar: { total: centavos(saldos.reduce((t, s) => t + s, 0)), cuentas: saldos.length },
    }),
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
    devolucionesHoy: resumenDevolucionesHoy(
      a.devoluciones.filter((d) =>
        [...d.devuelto, ...d.llevo].some((l) => {
          const p = l.productoId ? a.productos.find((x) => x.id === l.productoId) : undefined;
          return !!p && cats.has(p.categoria);
        }),
      ),
      ahora,
    ),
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
