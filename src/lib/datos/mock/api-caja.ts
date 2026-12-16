import "server-only";
import type { Rol } from "@/lib/auth/roles";
import { diaDeGuatemala } from "@/lib/fechas";
import { almacen } from "@/lib/mocks/store";
import { armarDia, armarMes, esperadoEnCaja, type DatosCaja } from "@/lib/reglas/caja";
import { centavos } from "@/lib/reglas/dinero";
import type { CuadreInput, TramitePaolaInput } from "@/schemas/caja.schema";
import { cobroConPago } from "@/lib/reglas/procesos";
import type { PagoEntrada } from "@/types/entrada";
import type { EnProceso, TramiteEnProceso } from "@/types/proceso";
import type { DiaCaja, MesCaja } from "@/types/caja";
import { ReglaNegocioError, SinPermisoError } from "@/lib/errores";

// ─── Cuadre de caja (solo Paola) ─────

function exigirPaola(rol: Rol) {
  if (rol !== "paola") throw new SinPermisoError();
}

function exigirDia(dia: string, ahora: Date) {
  if (dia > diaDeGuatemala(ahora)) throw new ReglaNegocioError("Ese día todavía no llega");
}

function datos(): DatosCaja {
  const a = almacen();
  const salidas = a.gastos.flatMap((g) =>
    g.items.flatMap((i) =>
      (i.adelantos ?? [])
        .filter((x) => x.deCaja)
        .map((x) => ({
          dia: x.dia,
          concepto: `Adelanto: ${i.nombre}`,
          monto: x.monto,
          registradoPor: x.registradoPor,
        })),
    ),
  );
  return {
    productos: a.productos,
    comprobantes: a.comprobantes,
    devoluciones: a.devoluciones,
    procesos: a.procesos,
    pagos: a.pagos,
    salidas,
    cuadres: a.caja.cuadres,
  };
}

export async function obtenerDiaCaja(rol: Rol, dia: string, ahora = new Date()): Promise<DiaCaja> {
  exigirPaola(rol);
  exigirDia(dia, ahora);
  return armarDia(datos(), dia);
}

export async function obtenerMesCaja(rol: Rol, mes: string, ahora = new Date()): Promise<MesCaja> {
  exigirPaola(rol);
  const hoy = diaDeGuatemala(ahora);
  if (mes > hoy.slice(0, 7)) throw new ReglaNegocioError("Ese mes todavía no llega");
  return armarMes(datos(), mes, hoy);
}

/** Guarda (o corrige) el cuadre del día con lo que hay en este momento. */
export async function cuadrarCaja(
  rol: Rol,
  nombre: string,
  dia: string,
  cuadre: CuadreInput,
  ahora = new Date(),
): Promise<DiaCaja> {
  exigirPaola(rol);
  exigirDia(dia, ahora);
  if (cuadre.aperturaManana !== undefined && cuadre.aperturaManana > cuadre.contado)
    throw new ReglaNegocioError("No puedes dejar para mañana más de lo que hay en caja");
  const actual = armarDia(datos(), dia);
  const esperado = esperadoEnCaja(cuadre.fondo, actual, cuadre.transferencias);
  almacen().caja.cuadres[dia] = {
    fondo: cuadre.fondo,
    contado: cuadre.contado,
    transferencias: cuadre.transferencias,
    ...(cuadre.aperturaManana !== undefined && { aperturaManana: cuadre.aperturaManana }),
    esperado,
    diferencia: centavos(cuadre.contado - esperado),
    ...(cuadre.nota && { nota: cuadre.nota }),
    por: nombre,
    fecha: ahora.toISOString(),
  };
  return armarDia(datos(), dia);
}

// ─── Trámites que Paola hace por su cuenta (sin pasar por el mostrador) ─────

/** Hoy (ahora mismo) o un día anterior a mediodía; nunca futuro ni de hace más de 400 días. */
function fechaDelTramite(dia: string | undefined, ahora: Date): string {
  const hoy = diaDeGuatemala(ahora);
  if (!dia || dia === hoy) return ahora.toISOString();
  exigirDia(dia, ahora);
  const limite = new Date(`${hoy}T12:00:00Z`);
  limite.setUTCDate(limite.getUTCDate() - 400);
  if (dia < limite.toISOString().slice(0, 10))
    throw new ReglaNegocioError("Ese día es muy antiguo");
  return new Date(`${dia}T18:00:00Z`).toISOString();
}

/**
 * Registra un trámite que Paola hizo por su cuenta (igual que TramitePaolaService del backend):
 * ya entregado (pagó en el local o por transferencia) o Listo para que el mostrador lo entregue.
 */
export async function crearTramitePaola(
  rol: Rol,
  nombre: string,
  datos: TramitePaolaInput,
  ahora = new Date(),
): Promise<EnProceso> {
  exigirPaola(rol);
  const a = almacen();
  let tramiteId: string | undefined;
  let tramiteNombre = datos.nombre ?? "";
  if (datos.tramiteId) {
    const t = a.tramites.find((x) => x.id === datos.tramiteId && x.activo !== false);
    if (!t) throw new ReglaNegocioError("Ese trámite ya no está en el catálogo");
    const modulo = a.modulosTramite.find((m) => m.id === t.moduloId);
    tramiteId = t.id;
    tramiteNombre = `${modulo?.nombre ?? "Otros"} · ${t.nombre}`;
  }
  const monto = centavos(datos.monto);
  const base = {
    id: `TP-${crypto.randomUUID()}`,
    tipo: "tramite" as const,
    responsable: "paola" as const,
    origen: "paola" as const,
    cliente: {
      nombre: datos.cliente?.nombre || "Sin nombre",
      ...(datos.cliente?.telefono && { telefono: datos.cliente.telefono }),
    },
    notas: [],
    ...(tramiteId && { tramiteId }),
    tramiteNombre,
  };
  let proceso: TramiteEnProceso;
  if (datos.modo === "entregado") {
    const fecha = fechaDelTramite(datos.dia, ahora);
    const transferencia = datos.medio === "transferencia";
    proceso = {
      ...base,
      fechaIngreso: fecha,
      estado: "entregado",
      pagoEntrada: { estado: "cancelado" },
      cobro: {
        total: monto,
        anticipo: monto,
        detalle: transferencia ? "Pagó por transferencia" : "Pagó en el local",
      },
      entrega: { fecha, entregadoPor: nombre },
      ...(transferencia && { transferido: monto }),
    };
  } else {
    const anticipo = datos.anticipo ? centavos(datos.anticipo) : undefined;
    if (anticipo !== undefined && anticipo > monto)
      throw new ReglaNegocioError("Lo que ya pagó no puede ser más que el total");
    const transferencia = anticipo !== undefined && datos.medioAnticipo === "transferencia";
    const pago = pagoAntes(anticipo, monto);
    const detalle =
      anticipo === undefined
        ? undefined
        : `Ya pagó Q ${anticipo.toFixed(2)} ${transferencia ? "por transferencia" : "en el local"}`;
    proceso = {
      ...base,
      fechaIngreso: ahora.toISOString(),
      estado: "listo",
      listoDesde: ahora.toISOString(),
      pagoEntrada: pago,
      cobro: cobroConPago(monto, pago, detalle),
      ...(transferencia && { transferido: anticipo }),
      ...(datos.pagaraDespues && {
        notas: [
          {
            id: `NP-${crypto.randomUUID()}`,
            autor: nombre,
            usuario: "paola",
            fecha: ahora.toISOString(),
            texto: 'El cliente pagará después: al entregarlo, elige "Pagará después"',
          },
        ],
      }),
    };
  }
  a.procesos.push(proceso);
  return proceso;
}

/** Lo que el cliente ya dejó: nada (pendiente), todo (cancelado) o una parte (anticipo). */
function pagoAntes(anticipo: number | undefined, monto: number): PagoEntrada {
  if (anticipo === undefined) return { estado: "pendiente" };
  if (anticipo === monto) return { estado: "cancelado" };
  return { estado: "anticipo", anticipo };
}

/** Quita uno que Paola anotó ya entregado (si se equivocó en el cierre). */
export async function quitarTramitePaola(rol: Rol, nombre: string, id: string): Promise<void> {
  exigirPaola(rol);
  const a = almacen();
  const i = a.procesos.findIndex((p) => p.id === id && p.origen === "paola");
  if (i < 0) throw new ReglaNegocioError("Ese trámite ya no existe");
  const p = a.procesos[i]!;
  if (!p.entrega || p.entrega.entregadoPor !== nombre)
    throw new ReglaNegocioError("Solo se pueden quitar los que registraste como ya entregados");
  if (p.archivosEntrega?.length)
    throw new ReglaNegocioError("Ese trámite tiene archivos: no se puede quitar");
  a.procesos.splice(i, 1);
}
