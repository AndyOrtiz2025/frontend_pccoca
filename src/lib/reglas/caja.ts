import { diaDeGuatemala } from "@/lib/fechas";
import type {
  CuadreGuardado,
  DiaCaja,
  EmpleadoCaja,
  MesCaja,
  SalidaCaja,
  SistemaCaja,
  TramiteDePaola,
} from "@/types/caja";
import type { Devolucion } from "@/types/devolucion";
import type { PagoCuenta } from "@/types/pendiente";
import type { EnProceso } from "@/types/proceso";
import type { Producto } from "@/types/producto";
import type { Comprobante } from "@/types/movimiento";
import type { Precio } from "@/types/tramite";
import { cobradoDeLinea } from "./descuento";
import { precioFijo } from "./procesos";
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
  /** Parte pagada por transferencia (no está en la caja). */
  transferido?: number;
}

export interface SalidaDelDia extends SalidaCaja {
  dia: string;
}

export interface DatosCaja {
  productos: Producto[];
  comprobantes: Comprobante[];
  devoluciones: Devolucion[];
  procesos: EnProceso[];
  pagos: PagoCuenta[];
  salidas: SalidaDelDia[];
  cuadres: Record<string, CuadreGuardado>;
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

/**
 * Trámites y servicios cuentan el día que se entregan, con todo lo cobrado (decidido por Andy: lo
 * que dejan al recibir un trámite se guarda aparte por si hay que devolverlo).
 */
function deEntregas(d: DatosCaja, enRango: EnRango): MovimientoCaja[] {
  return d.procesos.flatMap((p): MovimientoCaja[] => {
    const dia = p.entrega && p.cobro ? enRango(p.entrega.fecha) : undefined;
    if (!dia || !p.entrega || !p.cobro) return [];
    const tipo = p.tipo === "tramite" ? "tramites" : "servicios";
    return [
      {
        dia,
        empleado: p.entrega.entregadoPor,
        tipo,
        // Lo que quedó debiendo se cargó a Pendientes: entra como abono cuando lo pague.
        monto: centavos(p.cobro.total - (p.fiado ?? 0)),
        ...(p.transferido && { transferido: p.transferido }),
      },
    ];
  });
}

/** Todos los ingresos registrados entre dos días (AAAA-MM-DD, inclusive). */
export function movimientosCaja(d: DatosCaja, desde: string, hasta: string): MovimientoCaja[] {
  const enRango: EnRango = (fecha) => {
    const dia = diaDeGuatemala(fecha);
    return dia >= desde && dia <= hasta ? dia : undefined;
  };
  const abonos = d.pagos.flatMap((p) => {
    const dia = enRango(p.fecha);
    return dia ? [{ dia, empleado: p.registradoPor, tipo: "abonos" as const, monto: p.monto }] : [];
  });
  return [
    ...deVentas(d, enRango),
    ...deDevoluciones(d, enRango),
    ...deEntregas(d, enRango),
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
    transferencias: suma(movs.map((m) => m.transferido ?? 0)),
    cantidades: {
      ventasPaola: cuantos(movs, "ventasPaola"),
      ventasOscar: cuantos(movs, "ventasOscar"),
      tramites: cuantos(movs, "tramites"),
      servicios: cuantos(movs, "servicios"),
      abonos: cuantos(movs, "abonos"),
      devoluciones: cuantos(movs, "devoluciones"),
    },
  };
}

const cuantos = (movs: MovimientoCaja[], tipo: TipoCaja) =>
  movs.filter((m) => m.tipo === tipo).length;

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

/**
 * Lo que debería haber en efectivo: con lo que abrió + lo registrado − salidas − transferencias
 * (las que dice Paola y las que el sistema ya sabe, de sus trámites).
 */
export function esperadoEnCaja(
  fondo: number,
  dia: Pick<DiaCaja, "sistema" | "totalSalidas">,
  transferencias: number,
): number {
  return centavos(
    fondo + dia.sistema.total - dia.totalSalidas - transferencias - dia.sistema.transferencias,
  );
}

/** Los trámites que Paola anotó ya entregados ese día (los que hizo por su cuenta). */
export function tramitesDePaola(d: DatosCaja, dia: string): TramiteDePaola[] {
  return d.procesos.flatMap((p): TramiteDePaola[] => {
    if (p.tipo !== "tramite" || p.origen !== "paola" || !p.entrega || !p.cobro) return [];
    if (p.entrega.fecha !== p.fechaIngreso || diaDeGuatemala(p.entrega.fecha) !== dia) return [];
    return [
      {
        id: p.id,
        nombre: p.tramiteNombre,
        cliente: p.cliente.nombre,
        monto: p.cobro.total,
        medio: p.transferido ? "transferencia" : "caja",
      },
    ];
  });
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
    dePaola: tramitesDePaola(d, dia),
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
      const delDia = movs.filter((m) => m.dia === dia);
      const porTransferencia = suma(delDia.map((m) => m.transferido ?? 0));
      return {
        dia,
        sistema: suma(delDia.map((m) => m.monto)),
        salidas: sale,
        ...(c && {
          entro: centavos(c.contado - c.fondo + c.transferencias + porTransferencia + sale),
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

/** Trámite del catálogo para elegir rápido ("SAT · NIT por primera vez") con su precio fijo. */
export interface OpcionTramite {
  id: string;
  nombre: string;
  precio?: number;
}

/** Los trámites activos del catálogo con el nombre que se guarda ("Módulo · Trámite"). */
export function opcionesCatalogo(
  modulos: { id: string; nombre: string }[],
  tramites: { id: string; moduloId: string; nombre: string; precio: Precio; activo?: boolean }[],
): OpcionTramite[] {
  const modulo = new Map(modulos.map((m) => [m.id, m.nombre]));
  return tramites
    .filter((t) => t.activo !== false)
    .map((t) => {
      const precio = precioFijo(t.precio);
      return {
        id: t.id,
        nombre: `${modulo.get(t.moduloId) ?? "Otros"} · ${t.nombre}`,
        ...(precio !== undefined && { precio }),
      };
    })
    .sort((x, y) => x.nombre.localeCompare(y.nombre));
}

/** El id del catálogo si el texto es justo el nombre de un trámite (sin importar mayúsculas). */
export function delCatalogo(opciones: OpcionTramite[], texto: string): OpcionTramite | undefined {
  const t = texto.trim().toLowerCase();
  return opciones.find((o) => o.nombre.toLowerCase() === t);
}
