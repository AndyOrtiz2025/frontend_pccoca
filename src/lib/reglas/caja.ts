import { diaDeGuatemala } from "@/lib/fechas";
import type {
  CuadreGuardado,
  DiaCaja,
  EmpleadoCaja,
  MesCaja,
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
import { formatQ } from "@/lib/format";
import { centavos } from "./dinero";

/**
 * Cuadre de caja (igual que CajaService del backend). El empleado no registra nada extra: se
 * suma lo que el sistema ya tiene (ventas, trámites y servicios cobrados, abonos de Pendientes y
 * lo que pagaron de más en devoluciones). Paola dice con cuánto abrió y cuánto recaudó; lo que
 * sobra son ingresos fuera del sistema (impresiones, copias, internet…).
 */
export type TipoCaja =
  "ventasPaola" | "ventasOscar" | "tramites" | "servicios" | "abonos" | "devoluciones";

export interface MovimientoCaja {
  dia: string;
  empleado: string;
  tipo: TipoCaja;
  monto: number;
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
  const porCodigo = new Map(d.productos.map((p) => [p.codigo, p.categoria === "tecnologia"]));
  return d.comprobantes.flatMap((v) => {
    const dia = enRango(v.fecha);
    if (!dia) return [];
    const oscar = v.lineas
      .filter((l) => (l.productoId ? esDeOscar.get(l.productoId) : porCodigo.get(l.codigo)))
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

/** Lo que debería haber en efectivo: con lo que abrió + lo registrado − salidas − transferencias. */
export function esperadoEnCaja(
  fondo: number,
  dia: Pick<DiaCaja, "sistema" | "totalSalidas">,
  transferencias: number,
): number {
  return centavos(fondo + dia.sistema.total - dia.totalSalidas - transferencias);
}

/** Cómo se nombra el resultado del cuadre (positivo: ingresos fuera del sistema). */
export function estadoCuadre(diferencia: number) {
  if (diferencia === 0)
    return {
      tipo: "exacto" as const,
      titulo: "Cuadre exacto",
      detalle: "Todo lo recaudado está registrado",
    };
  if (diferencia > 0)
    return {
      tipo: "favor" as const,
      titulo: `Saldo a favor ${formatQ(diferencia)}`,
      detalle: "Ingresos fuera del sistema (impresiones, copias, internet…)",
    };
  return {
    tipo: "faltante" as const,
    titulo: `Faltante ${formatQ(-diferencia)}`,
    detalle: "Revisa qué pasó y deja una nota",
  };
}

/** Con cuánto dijo Paola que abriría en el último cierre antes de este día (si no, con lo que abrió). */
export function fondoSugerido(cuadres: Record<string, CuadreGuardado>, dia: string): number {
  const ultimo = Object.keys(cuadres)
    .filter((d) => d < dia)
    .sort((x, y) => x.localeCompare(y))
    .at(-1);
  if (!ultimo) return 0;
  const c = cuadres[ultimo]!;
  return c.aperturaManana ?? c.fondo;
}

export function armarDia(d: DatosCaja, dia: string): DiaCaja {
  const movs = movimientosCaja(d, dia, dia);
  const salidas = d.salidas
    .filter((x) => x.dia === dia)
    .map((x) => ({ concepto: x.concepto, monto: x.monto, registradoPor: x.registradoPor }));
  return {
    dia,
    sistema: sistemaDe(movs),
    porEmpleado: porEmpleado(movs),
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
  const salidas = d.salidas.filter((x) => x.dia >= desde && x.dia <= hasta);
  const cuadres = Object.entries(d.cuadres).filter(([dia]) => dia >= desde && dia <= hasta);
  const dias = new Set<string>([
    ...movs.map((m) => m.dia),
    ...salidas.map((x) => x.dia),
    ...cuadres.map(([dia]) => dia),
  ]);
  const lista = [...dias]
    .sort((x, y) => x.localeCompare(y))
    .map((dia) => {
      const c = d.cuadres[dia];
      const sale = suma(salidas.filter((x) => x.dia === dia).map((x) => x.monto));
      return {
        dia,
        sistema: suma(movs.filter((m) => m.dia === dia).map((m) => m.monto)),
        salidas: sale,
        ...(c && {
          entro: centavos(c.contado - c.fondo + c.transferencias + sale),
          diferencia: c.diferencia,
        }),
        cuadrado: !!c,
      };
    });
  const s = sistemaDe(movs);
  const totalSalidas = suma(salidas.map((x) => x.monto));
  const diferencias = cuadres.map(([, c]) => c.diferencia);
  const fuera = suma(diferencias.filter((x) => x > 0));
  const faltantes = suma(diferencias.filter((x) => x < 0).map((x) => -x));
  return {
    mes,
    dias: lista,
    totales: {
      ventasPaola: s.ventasPaola,
      ventasOscar: s.ventasOscar,
      tramites: s.tramites,
      servicios: s.servicios,
      abonos: s.abonos,
      devoluciones: s.devoluciones,
      fueraDelSistema: fuera,
      faltantes,
      salidas: totalSalidas,
      total: centavos(s.total + fuera - faltantes - totalSalidas),
    },
    diasSinCuadre: lista.filter((x) => !x.cuadrado).length,
    porEmpleado: porEmpleado(movs),
  };
}
