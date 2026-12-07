import { diaDeGuatemala } from "@/lib/fechas";
import type {
  CuadreGuardado,
  DiaCaja,
  EmpleadoCaja,
  MesCaja,
  MovimientoExterno,
  SalidaCaja,
  SistemaCaja,
} from "@/types/caja";
import type { Devolucion } from "@/types/devolucion";
import type { Entrada } from "@/types/entrada";
import type { PagoCuenta } from "@/types/pendiente";
import type { EnProceso } from "@/types/proceso";
import type { Producto } from "@/types/producto";
import type { Tramite } from "@/types/tramite";
import type { Comprobante } from "@/types/movimiento";
import { cobradoDeLinea } from "./descuento";
import { centavos } from "./dinero";

/**
 * Cuadre de caja (igual que CajaService del backend). El empleado no registra nada extra: se
 * suma lo que el sistema ya tiene (ventas, trámites y servicios cobrados, abonos de Pendientes y
 * lo que pagaron de más en devoluciones). Paola anota lo que entró por fuera y lo que contó.
 */
export type TipoCaja =
  "ventasPaola" | "ventasOscar" | "tramites" | "servicios" | "abonos" | "devoluciones";

export interface MovimientoCaja {
  dia: string;
  empleado: string;
  tipo: TipoCaja;
  monto: number;
}

export interface ExternoDelDia extends MovimientoExterno {
  dia: string;
}

export interface SalidaDelDia extends SalidaCaja {
  dia: string;
}

export interface DatosCaja {
  productos: Producto[];
  comprobantes: Comprobante[];
  devoluciones: Devolucion[];
  entradas: Entrada[];
  procesos: EnProceso[];
  pagos: PagoCuenta[];
  tramites: Tramite[];
  externos: ExternoDelDia[];
  salidas: SalidaDelDia[];
  cuadres: Record<string, CuadreGuardado>;
}

/** Lo que el cliente dejó al recibir el trámite: el anticipo, o todo si pagó "Cancelado" y el precio es fijo. */
export function alRecibir(
  pago: { estado: string; anticipo?: number } | undefined,
  precioFijo: number | undefined,
): number {
  if (pago?.estado === "anticipo" && pago.anticipo !== undefined) return pago.anticipo;
  if (pago?.estado === "cancelado" && precioFijo !== undefined) return precioFijo;
  return 0;
}

type EnRango = (fecha: string) => string | undefined;

function deVentas(d: DatosCaja, enRango: EnRango): MovimientoCaja[] {
  const esDeOscar = new Map(d.productos.map((p) => [p.id, p.categoria === "tecnologia"]));
  return d.comprobantes.flatMap((v) => {
    const dia = enRango(v.fecha);
    if (!dia) return [];
    const oscar = v.lineas
      .filter((l) => l.productoId && esDeOscar.get(l.productoId))
      .reduce((t, l) => t + cobradoDeLinea(l), 0);
    const paola = v.lineas.reduce((t, l) => t + cobradoDeLinea(l), 0) - oscar;
    const movs: MovimientoCaja[] = [];
    if (paola) movs.push({ dia, empleado: v.atendio, tipo: "ventasPaola", monto: centavos(paola) });
    if (oscar) movs.push({ dia, empleado: v.atendio, tipo: "ventasOscar", monto: centavos(oscar) });
    return movs;
  });
}

function deDevoluciones(d: DatosCaja, enRango: EnRango): MovimientoCaja[] {
  return d.devoluciones.flatMap((x) => {
    const dia = enRango(x.fecha);
    return dia && x.diferencia > 0
      ? [{ dia, empleado: x.atendio, tipo: "devoluciones" as const, monto: x.diferencia }]
      : [];
  });
}

function deTramitesRecibidos(
  d: DatosCaja,
  enRango: EnRango,
  precioFijo: Map<string, number>,
): MovimientoCaja[] {
  return d.entradas.flatMap((e) => {
    if (e.tipo !== "tramite" || e.descartada) return [];
    const dia = enRango(e.fecha);
    const dejo = alRecibir(e.pago, precioFijo.get(e.tramiteId));
    return dia && dejo > 0
      ? [{ dia, empleado: e.enviadaPor, tipo: "tramites" as const, monto: dejo }]
      : [];
  });
}

function deEntregas(
  d: DatosCaja,
  enRango: EnRango,
  precioFijo: Map<string, number>,
): MovimientoCaja[] {
  return d.procesos.flatMap((p): MovimientoCaja[] => {
    const dia = p.entrega && p.cobro ? enRango(p.entrega.fecha) : undefined;
    if (!dia || !p.entrega || !p.cobro) return [];
    const empleado = p.entrega.entregadoPor;
    if (p.tipo !== "tramite")
      return [{ dia, empleado, tipo: "servicios" as const, monto: p.cobro.total }];
    const resto = centavos(p.cobro.total - alRecibir(p.pagoEntrada, precioFijo.get(p.tramiteId)));
    return resto > 0 ? [{ dia, empleado, tipo: "tramites" as const, monto: resto }] : [];
  });
}

/** Todos los ingresos registrados entre dos días (AAAA-MM-DD, inclusive). */
export function movimientosCaja(d: DatosCaja, desde: string, hasta: string): MovimientoCaja[] {
  const enRango: EnRango = (fecha) => {
    const dia = diaDeGuatemala(fecha);
    return dia >= desde && dia <= hasta ? dia : undefined;
  };
  const precioFijo = new Map(
    d.tramites
      .filter((t) => t.precio.monto !== null && t.precio.montoMax === undefined)
      .map((t) => [t.id, t.precio.monto as number]),
  );
  const abonos = d.pagos.flatMap((p) => {
    const dia = enRango(p.fecha);
    return dia ? [{ dia, empleado: p.registradoPor, tipo: "abonos" as const, monto: p.monto }] : [];
  });
  return [
    ...deVentas(d, enRango),
    ...deDevoluciones(d, enRango),
    ...deTramitesRecibidos(d, enRango, precioFijo),
    ...deEntregas(d, enRango, precioFijo),
    ...abonos,
  ];
}

const suma = (montos: number[]) => centavos(montos.reduce((t, m) => t + m, 0));
const deTipo = (movs: MovimientoCaja[], tipo: TipoCaja) =>
  suma(movs.filter((m) => m.tipo === tipo).map((m) => m.monto));

export function sistemaDe(movs: MovimientoCaja[]): SistemaCaja {
  return {
    ventasPaola: deTipo(movs, "ventasPaola"),
    ventasOscar: deTipo(movs, "ventasOscar"),
    tramites: deTipo(movs, "tramites"),
    servicios: deTipo(movs, "servicios"),
    abonos: deTipo(movs, "abonos"),
    devoluciones: deTipo(movs, "devoluciones"),
    total: suma(movs.map((m) => m.monto)),
  };
}

export function porEmpleado(movs: MovimientoCaja[]): EmpleadoCaja[] {
  const de = new Map<string, MovimientoCaja[]>();
  for (const m of movs) {
    const nombre = m.empleado || "Sin nombre";
    de.set(nombre, [...(de.get(nombre) ?? []), m]);
  }
  return [...de]
    .map(([nombre, suyos]) => ({
      nombre,
      ventas: centavos(deTipo(suyos, "ventasPaola") + deTipo(suyos, "ventasOscar")),
      tramites: centavos(deTipo(suyos, "tramites") + deTipo(suyos, "servicios")),
      abonos: deTipo(suyos, "abonos"),
      devoluciones: deTipo(suyos, "devoluciones"),
      total: suma(suyos.map((m) => m.monto)),
    }))
    .sort((x, y) => y.total - x.total);
}

/** Lo que debería haber en efectivo: fondo + sistema + externos − salidas − transferencias. */
export function esperadoEnCaja(
  fondo: number,
  dia: Pick<DiaCaja, "sistema" | "totalExternos" | "totalSalidas">,
  transferencias: number,
): number {
  return centavos(
    fondo + dia.sistema.total + dia.totalExternos - dia.totalSalidas - transferencias,
  );
}

/** El sencillo del último cuadre (si no hay, cero). */
export function fondoSugerido(cuadres: Record<string, CuadreGuardado>, dia: string): number {
  const anteriores = Object.keys(cuadres)
    .filter((d) => d <= dia)
    .sort((x, y) => x.localeCompare(y));
  const ultimo = anteriores.at(-1);
  return ultimo ? cuadres[ultimo]!.fondo : 0;
}

export function armarDia(d: DatosCaja, dia: string): DiaCaja {
  const movs = movimientosCaja(d, dia, dia);
  const externos = d.externos
    .filter((x) => x.dia === dia)
    .map((x) => ({
      id: x.id,
      concepto: x.concepto,
      monto: x.monto,
      registradoPor: x.registradoPor,
    }));
  const salidas = d.salidas
    .filter((x) => x.dia === dia)
    .map((x) => ({ concepto: x.concepto, monto: x.monto, registradoPor: x.registradoPor }));
  return {
    dia,
    sistema: sistemaDe(movs),
    porEmpleado: porEmpleado(movs),
    externos,
    totalExternos: suma(externos.map((x) => x.monto)),
    salidas,
    totalSalidas: suma(salidas.map((x) => x.monto)),
    fondoSugerido: fondoSugerido(d.cuadres, dia),
    ...(d.cuadres[dia] && { cuadre: d.cuadres[dia] }),
  };
}

/** Resumen del mes `mes` (AAAA-MM) hasta `hoy` (AAAA-MM-DD). */
export function armarMes(d: DatosCaja, mes: string, hoy: string): MesCaja {
  const desde = `${mes}-01`;
  const finMes = `${mes}-31`;
  const hasta = finMes < hoy ? finMes : hoy;
  const movs = movimientosCaja(d, desde, hasta);
  const externos = d.externos.filter((x) => x.dia >= desde && x.dia <= hasta);
  const salidas = d.salidas.filter((x) => x.dia >= desde && x.dia <= hasta);
  const cuadres = Object.entries(d.cuadres).filter(([dia]) => dia >= desde && dia <= hasta);
  const dias = new Set<string>([
    ...movs.map((m) => m.dia),
    ...externos.map((x) => x.dia),
    ...salidas.map((x) => x.dia),
    ...cuadres.map(([dia]) => dia),
  ]);
  const lista = [...dias]
    .sort((x, y) => x.localeCompare(y))
    .map((dia) => {
      const c = d.cuadres[dia];
      return {
        dia,
        sistema: suma(movs.filter((m) => m.dia === dia).map((m) => m.monto)),
        externos: suma(externos.filter((x) => x.dia === dia).map((x) => x.monto)),
        salidas: suma(salidas.filter((x) => x.dia === dia).map((x) => x.monto)),
        ...(c && { contado: c.contado, diferencia: c.diferencia }),
        cuadrado: !!c,
      };
    });
  const s = sistemaDe(movs);
  const totalExternos = suma(externos.map((x) => x.monto));
  const totalSalidas = suma(salidas.map((x) => x.monto));
  const diferencias = cuadres.map(([, c]) => c.diferencia);
  return {
    mes,
    dias: lista,
    totales: {
      ...Object.fromEntries(Object.entries(s).filter(([k]) => k !== "total")),
      externos: totalExternos,
      salidas: totalSalidas,
      total: centavos(s.total + totalExternos - totalSalidas),
    } as MesCaja["totales"],
    sobrantes: suma(diferencias.filter((x) => x > 0)),
    faltantes: suma(diferencias.filter((x) => x < 0).map((x) => -x)),
    diasSinCuadre: lista.filter((x) => !x.cuadrado).length,
    porEmpleado: porEmpleado(movs),
  };
}
