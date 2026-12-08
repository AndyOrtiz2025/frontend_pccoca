import "server-only";
import type { Rol } from "@/lib/auth/roles";
import { diaDeGuatemala } from "@/lib/fechas";
import { almacen } from "@/lib/mocks/store";
import { armarDia, armarMes, esperadoEnCaja, type DatosCaja } from "@/lib/reglas/caja";
import { centavos } from "@/lib/reglas/dinero";
import type { CuadreInput } from "@/schemas/caja.schema";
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
    entradas: a.entradas,
    procesos: a.procesos,
    pagos: a.pagos,
    tramites: a.tramites,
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
