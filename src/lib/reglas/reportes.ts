import type { MovimientoRegistrado } from "@/lib/mocks/store";
import { diaDeGuatemala } from "@/lib/fechas";
import type { Devolucion } from "@/types/devolucion";
import type { Autorizador, Comprobante, LineaComprobante } from "@/types/movimiento";
import type { Cargo, PagoCuenta } from "@/types/pendiente";
import type { EnProceso } from "@/types/proceso";
import type { Categoria, Presentacion, Producto } from "@/types/producto";
import type { Compra, Proveedor, Reclamo } from "@/types/proveedor";
import { totalCargo } from "./cuentas";
import { cobradoDeLinea } from "./descuento";
import { centavos } from "./dinero";

export type Dueno = "paola" | "oscar";

/** Qué maneja cada quien (sección 17): Paola, Librería y Varios con Trámites; Oscar, Tecnología. */
export const CATEGORIAS_DE: Record<Dueno, Categoria[]> = {
  paola: ["libreria", "varios"],
  oscar: ["tecnologia"],
};

export const ETIQUETA_LINEA: Record<Categoria, string> = {
  libreria: "Librería",
  varios: "Productos Varios",
  tecnologia: "Tecnología",
};

/** Gastos que vienen en la lista cada mes (sección 15.2). */
export const GASTOS_FIJOS = [
  { id: "fijo-agua", nombre: "Agua" },
  { id: "fijo-luz", nombre: "Luz" },
  { id: "fijo-internet", nombre: "Internet" },
  { id: "fijo-alquiler", nombre: "Alquiler" },
];

export interface GastoItem {
  id: string;
  nombre: string;
  monto: number;
  /** Se repite cada mes: el monto del mes anterior se copia solo. */
  fijo: boolean;
}

export interface GastosMes {
  dueno: Dueno;
  /** AAAA-MM */
  mes: string;
  items: GastoItem[];
}

/** "2026-11" del día en Guatemala. */
export const mesDe = (fecha: string | Date) => diaDeGuatemala(fecha).slice(0, 7);

export function mesAnterior(mes: string): string {
  const [a, m] = mes.split("-").map(Number) as [number, number];
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, "0")}`;
}

/**
 * Gastos de un mes: si todavía no se anotó nada, se arma con los fijos del último mes que tenga
 * datos (mismo monto) para que solo se cambie lo que varió. Los imprevistos no se copian.
 */
export function gastosDelMes(registros: GastosMes[], dueno: Dueno, mes: string): GastoItem[] {
  const propio = registros.find((g) => g.dueno === dueno && g.mes === mes);
  if (propio) return propio.items;
  const anterior = registros
    .filter((g) => g.dueno === dueno && g.mes < mes)
    .sort((x, y) => y.mes.localeCompare(x.mes))[0];
  if (anterior) return anterior.items.filter((i) => i.fijo).map((i) => ({ ...i }));
  return GASTOS_FIJOS.map((g) => ({ ...g, monto: 0, fijo: true }));
}

export interface DatosReporte {
  productos: Producto[];
  comprobantes: Comprobante[];
  /** Costo por unidad de cada línea vendida, guardado el día de la venta (por comprobante). */
  costosVenta: Record<string, (number | undefined)[]>;
  devoluciones: Devolucion[];
  cargos: Cargo[];
  pagos: PagoCuenta[];
  /** Costo por unidad de los cargos de producto, guardado el día que se lo llevó. */
  costosCargo: Record<string, number>;
  movimientos: MovimientoRegistrado[];
  procesos: EnProceso[];
  reclamos: Reclamo[];
  compras: Compra[];
  proveedores: Proveedor[];
  gastos: GastosMes[];
}

export interface FilaTop {
  productoId: string;
  codigo: string;
  nombre: string;
  /** En unidades (un paquete cuenta sus unidades). */
  cantidad: number;
  monto: number;
}

export interface ReporteMensual {
  dueno: Dueno;
  mes: string;
  /** Ventas por línea, ya con lo cobrado de pendientes y el efecto de las devoluciones. */
  lineas: { linea: string; monto: number }[];
  ventasProductos: number;
  /** Trámites (Paola) o servicios técnicos (Oscar) entregados en el mes. */
  servicios: { etiqueta: string; monto: number; cantidad: number };
  ingresos: number;
  costoVendido: number;
  gananciaProductos: number;
  /** Líneas vendidas sin costo configurado: la ganancia de esas no se puede calcular bien. */
  lineasSinCosto: number;
  gastos: { items: GastoItem[]; insumos: number; total: number };
  gananciaNeta: number;
  anterior: { ingresos: number; gananciaNeta: number };
  top: FilaTop[];
  sinMovimiento: { productoId: string; codigo: string; nombre: string }[];
  mermas: {
    lista: {
      fecha: string;
      nombre: string;
      presentacion: Presentacion;
      cantidad: number;
      motivo?: string;
      registradoPor: string;
      valor: number;
    }[];
    unidades: number;
    valor: number;
  };
  /** Vales de descuento del mes: solo la parte que cae en sus productos. */
  descuentos: {
    cantidad: number;
    total: number;
    porAutorizo: Record<Autorizador, number>;
    lista: {
      fecha: string;
      comprobanteId: string;
      monto: number;
      autorizo: Autorizador;
      motivo: string;
      atendio: string;
    }[];
  };
  devoluciones: {
    cantidad: number;
    valorDevuelto: number;
    defectuosos: number;
    diferenciaPagada: number;
    fueraDePlazo: number;
  };
  reclamos: {
    pendientes: number;
    valorPendiente: number;
    repuestos: number;
    reembolsado: number;
    perdida: number;
  };
  compras: { total: number; cantidad: number; porProveedor: { nombre: string; total: number }[] };
}

const unidades = (p: Producto | undefined, presentacion: Presentacion, cantidad: number) =>
  presentacion === "paquete" ? cantidad * (p?.fraccionable?.unidadesPorPaquete ?? 1) : cantidad;

/** Costo actual de una presentación (para ventas viejas que no guardaron su costo). */
export function costoActual(p: Producto | undefined, presentacion: Presentacion) {
  if (!p) return undefined;
  return presentacion === "paquete" ? p.fraccionable?.costoPaquete : p.costo;
}

const precioActual = (p: Producto | undefined, presentacion: Presentacion) =>
  !p ? 0 : presentacion === "paquete" ? (p.fraccionable?.precioPaquete ?? 0) : p.precio;

/**
 * Lo cobrado de pendientes, cargo por cargo. Un cargo cuenta como venta hasta que se paga:
 * "Pagar seleccionados" va a sus cargos y los abonos a los más antiguos primero. Si alguien
 * abona de más (pago anticipado), ese saldo se usa cuando se lleve algo después.
 */
export function cobrosDeCargos(
  cargos: Cargo[],
  pagos: PagoCuenta[],
): { cargoId: string; monto: number; fecha: string; completo: boolean }[] {
  const salida: { cargoId: string; monto: number; fecha: string; completo: boolean }[] = [];
  const cuentas = new Set(cargos.map((c) => c.cuentaId));
  for (const cuenta of cuentas) {
    const propios = cargos
      .filter((c) => c.cuentaId === cuenta)
      .sort((x, y) => x.fecha.localeCompare(y.fecha));
    const resta = new Map(propios.map((c) => [c.id, totalCargo(c)]));
    const eventos = [
      ...propios.map((c) => ({ fecha: c.fecha, cargo: c })),
      ...pagos.filter((p) => p.cuentaId === cuenta).map((p) => ({ fecha: p.fecha, pago: p })),
    ].sort((x, y) => x.fecha.localeCompare(y.fecha) || ("cargo" in x ? -1 : 1));
    let credito = 0;
    const aplicar = (c: Cargo, disponible: number, fecha: string) => {
      const falta = resta.get(c.id) ?? 0;
      const monto = centavos(Math.min(falta, disponible));
      if (monto <= 0) return 0;
      const queda = centavos(falta - monto);
      resta.set(c.id, queda);
      salida.push({ cargoId: c.id, monto, fecha, completo: queda <= 0 });
      return monto;
    };
    const vigentes = (hasta: string) => propios.filter((c) => c.fecha <= hasta);
    for (const e of eventos) {
      if ("cargo" in e && e.cargo) {
        if (credito > 0) credito = centavos(credito - aplicar(e.cargo, credito, e.fecha));
        continue;
      }
      const pago = (e as { pago: PagoCuenta }).pago;
      let disponible = pago.monto;
      if (pago.tipo === "cargos") {
        for (const id of pago.cargoIds) {
          const c = propios.find((x) => x.id === id);
          if (c) disponible = centavos(disponible - aplicar(c, disponible, pago.fecha));
        }
      }
      for (const c of vigentes(pago.fecha)) {
        if (disponible <= 0) break;
        disponible = centavos(disponible - aplicar(c, disponible, pago.fecha));
      }
      credito = centavos(credito + disponible);
    }
  }
  return salida;
}

/** Arma el reporte del mes de Paola u Oscar con todo lo que el sistema ya registró. */
export function armarReporte(d: DatosReporte, dueno: Dueno, mes: string): ReporteMensual {
  const cats = new Set(CATEGORIAS_DE[dueno]);
  const porId = new Map(d.productos.map((p) => [p.id, p]));
  const porCodigo = new Map(d.productos.map((p) => [p.codigo, p]));
  const productoDe = (l: { productoId?: string; codigo: string }) =>
    l.productoId ? porId.get(l.productoId) : porCodigo.get(l.codigo);
  const mio = (p: Producto | undefined) => !!p && cats.has(p.categoria);
  const enMes = (fecha: string) => mesDe(fecha) === mes;

  const ventasLinea = new Map<Categoria, number>();
  const sumarLinea = (c: Categoria, monto: number) =>
    ventasLinea.set(c, centavos((ventasLinea.get(c) ?? 0) + monto));
  let costoVendido = 0;
  let lineasSinCosto = 0;
  const top = new Map<string, FilaTop>();
  const conMovimiento = new Set<string>();
  const contarTop = (p: Producto, presentacion: Presentacion, cantidad: number, monto: number) => {
    const fila = top.get(p.id) ?? {
      productoId: p.id,
      codigo: p.codigo,
      nombre: p.nombre,
      cantidad: 0,
      monto: 0,
    };
    fila.cantidad += unidades(p, presentacion, cantidad);
    fila.monto = centavos(fila.monto + monto);
    top.set(p.id, fila);
  };
  const costoDe = (p: Producto | undefined, l: LineaComprobante, guardado?: number) => {
    const c = guardado ?? costoActual(p, l.presentacion);
    if (c === undefined) {
      lineasSinCosto++;
      return 0;
    }
    return c * l.cantidad;
  };

  // 1. Ventas de mostrador (lo cobrado de verdad: si hubo vale, ya sin su parte).
  const descuentos: ReporteMensual["descuentos"] = {
    cantidad: 0,
    total: 0,
    porAutorizo: { Paola: 0, Oscar: 0 },
    lista: [],
  };
  for (const v of d.comprobantes) {
    if (!enMes(v.fecha)) continue;
    let descuentoMio = 0;
    v.lineas.forEach((l, i) => {
      const p = productoDe(l);
      if (!mio(p)) return;
      const cobrado = cobradoDeLinea(l);
      descuentoMio += l.descuento ?? 0;
      sumarLinea(p!.categoria, cobrado);
      costoVendido += costoDe(p, l, d.costosVenta[v.id]?.[i]);
      contarTop(p!, l.presentacion, l.cantidad, cobrado);
      conMovimiento.add(p!.id);
    });
    if (v.vale && descuentoMio > 0) {
      const monto = centavos(descuentoMio);
      descuentos.cantidad++;
      descuentos.total = centavos(descuentos.total + monto);
      descuentos.porAutorizo[v.vale.autorizo] = centavos(
        descuentos.porAutorizo[v.vale.autorizo] + monto,
      );
      descuentos.lista.push({
        fecha: v.fecha,
        comprobanteId: v.id,
        monto,
        autorizo: v.vale.autorizo,
        motivo: v.vale.motivo,
        atendio: v.atendio,
      });
    }
  }
  descuentos.lista.sort((x, y) => y.fecha.localeCompare(x.fecha));

  // 2. Devoluciones: lo devuelto resta y lo que se llevó a cambio suma.
  const dev = {
    cantidad: 0,
    valorDevuelto: 0,
    defectuosos: 0,
    diferenciaPagada: 0,
    fueraDePlazo: 0,
  };
  for (const x of d.devoluciones) {
    if (!enMes(x.fecha)) continue;
    let toca = false;
    for (const l of x.devuelto) {
      const p = productoDe(l);
      if (!mio(p)) continue;
      toca = true;
      sumarLinea(p!.categoria, -l.subtotal);
      dev.valorDevuelto = centavos(dev.valorDevuelto + l.subtotal);
      // En buen estado vuelve al stock: deja de ser costo de lo vendido.
      if (l.estado === "buen_estado")
        costoVendido -= (costoActual(p, l.presentacion) ?? 0) * l.cantidad;
      else dev.defectuosos += l.cantidad;
    }
    let llevoMio = 0;
    for (const l of x.llevo) {
      const p = productoDe(l);
      if (!mio(p)) continue;
      toca = true;
      llevoMio += l.subtotal;
      sumarLinea(p!.categoria, l.subtotal);
      costoVendido += costoDe(p, l);
      contarTop(p!, l.presentacion, l.cantidad, l.subtotal);
      conMovimiento.add(p!.id);
    }
    if (x.totalLlevo > 0)
      dev.diferenciaPagada = centavos(
        dev.diferenciaPagada + (x.diferencia * llevoMio) / x.totalLlevo,
      );
    if (toca) {
      dev.cantidad++;
      if (x.autorizo) dev.fueraDePlazo++;
    }
  }

  // 3. Pendientes: cuentan cuando se pagan (lo que se cobró este mes).
  const cargoPorId = new Map(d.cargos.map((c) => [c.id, c]));
  let cobradoLibre = 0;
  for (const cobro of cobrosDeCargos(d.cargos, d.pagos)) {
    if (!enMes(cobro.fecha)) continue;
    const c = cargoPorId.get(cobro.cargoId)!;
    const p = c.productoId ? porId.get(c.productoId) : undefined;
    // Lo que no es de inventario (impresiones, servicios de mostrador) es de Paola.
    if (!p) {
      if (dueno === "paola") cobradoLibre = centavos(cobradoLibre + cobro.monto);
      continue;
    }
    if (!mio(p)) continue;
    sumarLinea(p.categoria, cobro.monto);
    const proporcion = cobro.monto / totalCargo(c);
    const costo = d.costosCargo[c.id] ?? p.costo;
    if (costo === undefined) lineasSinCosto++;
    else costoVendido += costo * c.cantidad * proporcion;
    if (cobro.completo) contarTop(p, "unidad", c.cantidad, totalCargo(c));
  }
  // Se llevó algo fiado este mes: el producto sí tuvo movimiento.
  for (const c of d.cargos) {
    const p = c.productoId ? porId.get(c.productoId) : undefined;
    if (p && mio(p) && enMes(c.fecha)) conMovimiento.add(p.id);
  }

  const lineas = CATEGORIAS_DE[dueno].map((c) => ({
    linea: ETIQUETA_LINEA[c],
    monto: ventasLinea.get(c) ?? 0,
  }));
  if (dueno === "paola" && cobradoLibre > 0)
    lineas.push({ linea: "Otros cobros de pendientes", monto: cobradoLibre });
  const ventasProductos = centavos(lineas.reduce((t, l) => t + l.monto, 0));

  // 4. Trámites (Paola) o servicios técnicos (Oscar) entregados en el mes.
  const tipo = dueno === "paola" ? "tramite" : "servicio";
  const entregados = d.procesos.filter(
    (p) => p.tipo === tipo && p.entrega && enMes(p.entrega.fecha) && p.cobro,
  );
  const servicios = {
    etiqueta: dueno === "paola" ? "Trámites" : "Servicios técnicos",
    cantidad: entregados.length,
    monto: centavos(entregados.reduce((t, p) => t + p.cobro!.total, 0)),
  };

  // 5. Gastos: los anotados más los insumos de uso interno (automático, a costo).
  const items = gastosDelMes(d.gastos, dueno, mes);
  const insumos = centavos(
    d.movimientos
      .filter((m) => m.tipo === "consumo_interno" && enMes(m.fecha))
      .reduce((t, m) => {
        const p = porId.get(m.productoId);
        return mio(p) ? t + (costoActual(p, m.presentacion) ?? 0) * m.cantidad : t;
      }, 0),
  );
  const totalGastos = centavos(items.reduce((t, i) => t + i.monto, 0) + insumos);

  costoVendido = centavos(costoVendido);
  const ingresos = centavos(ventasProductos + servicios.monto);
  const gananciaProductos = centavos(ventasProductos - costoVendido);
  const gananciaNeta = centavos(gananciaProductos + servicios.monto - totalGastos);

  // 6. Mermas (valor perdido según precio de venta, sección 15.4).
  let unidadesMerma = 0;
  const listaMermas = d.movimientos
    .filter((m) => m.tipo === "merma" && enMes(m.fecha) && mio(porId.get(m.productoId)))
    .sort((x, y) => y.fecha.localeCompare(x.fecha))
    .map((m) => {
      const p = porId.get(m.productoId)!;
      unidadesMerma += unidades(p, m.presentacion, m.cantidad);
      return {
        fecha: m.fecha,
        nombre: p.nombre,
        presentacion: m.presentacion,
        cantidad: m.cantidad,
        motivo: m.motivo,
        registradoPor: m.registradoPor,
        valor: centavos(precioActual(p, m.presentacion) * m.cantidad),
      };
    });

  // 7. Reclamos a proveedores.
  const recl = { pendientes: 0, valorPendiente: 0, repuestos: 0, reembolsado: 0, perdida: 0 };
  for (const r of d.reclamos) {
    if (!mio(porId.get(r.productoId))) continue;
    const valor = centavos(r.costoUnitario * r.cantidad);
    if (r.estado === "pendiente") {
      recl.pendientes++;
      recl.valorPendiente = centavos(recl.valorPendiente + valor);
      continue;
    }
    if (!r.resolucion || !enMes(r.resolucion.fecha)) continue;
    if (r.estado === "repuesto") recl.repuestos++;
    if (r.estado === "reembolsado")
      recl.reembolsado = centavos(recl.reembolsado + (r.resolucion.monto ?? valor));
    if (r.estado === "perdida") recl.perdida = centavos(recl.perdida + valor);
  }

  // 8. Compras a proveedores (solo las líneas de sus categorías).
  const porProveedor = new Map<string, number>();
  let cantidadCompras = 0;
  for (const c of d.compras) {
    if (!enMes(c.fecha)) continue;
    const total = c.lineas
      .filter((l) => mio(porId.get(l.productoId)))
      .reduce((t, l) => t + l.subtotal, 0);
    if (total <= 0) continue;
    cantidadCompras++;
    porProveedor.set(c.proveedorId, centavos((porProveedor.get(c.proveedorId) ?? 0) + total));
  }
  const nombreProveedor = new Map(d.proveedores.map((p) => [p.id, p.nombre]));

  return {
    dueno,
    mes,
    lineas,
    ventasProductos,
    servicios,
    ingresos,
    costoVendido,
    gananciaProductos,
    lineasSinCosto,
    gastos: { items, insumos, total: totalGastos },
    gananciaNeta,
    anterior: { ingresos: 0, gananciaNeta: 0 },
    top: [...top.values()].sort((x, y) => y.cantidad - x.cantidad || y.monto - x.monto).slice(0, 5),
    sinMovimiento: d.productos
      .filter((p) => p.activo && mio(p) && !conMovimiento.has(p.id))
      .sort((x, y) => x.nombre.localeCompare(y.nombre, "es"))
      .map((p) => ({ productoId: p.id, codigo: p.codigo, nombre: p.nombre })),
    mermas: {
      lista: listaMermas,
      unidades: unidadesMerma,
      valor: centavos(listaMermas.reduce((t, m) => t + m.valor, 0)),
    },
    descuentos,
    devoluciones: dev,
    reclamos: recl,
    compras: {
      total: centavos([...porProveedor.values()].reduce((t, v) => t + v, 0)),
      cantidad: cantidadCompras,
      porProveedor: [...porProveedor]
        .map(([id, total]) => ({ nombre: nombreProveedor.get(id) ?? "Proveedor", total }))
        .sort((x, y) => y.total - x.total),
    },
  };
}

/** Reporte con la comparación (neutral) contra el mes anterior. */
export function reporteConAnterior(d: DatosReporte, dueno: Dueno, mes: string): ReporteMensual {
  const actual = armarReporte(d, dueno, mes);
  const previo = armarReporte(d, dueno, mesAnterior(mes));
  return {
    ...actual,
    anterior: { ingresos: previo.ingresos, gananciaNeta: previo.gananciaNeta },
  };
}

const MESES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

/** "2026-11" → "Noviembre 2026". */
export function nombreMes(mes: string): string {
  const [a, m] = mes.split("-").map(Number) as [number, number];
  return `${MESES[m - 1]} ${a}`;
}

/** Los últimos `cuantos` meses, del actual hacia atrás (para el selector). */
export function ultimosMeses(actual: string, cuantos = 12): string[] {
  const salida = [actual];
  while (salida.length < cuantos) salida.push(mesAnterior(salida.at(-1)!));
  return salida;
}
