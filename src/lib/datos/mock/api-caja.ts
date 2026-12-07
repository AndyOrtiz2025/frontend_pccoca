import "server-only";
import type { Rol } from "@/lib/auth/roles";
import { diaDeGuatemala } from "@/lib/fechas";
import { almacen } from "@/lib/mocks/store";
import { armarDia, armarMes, esperadoEnCaja, type DatosCaja } from "@/lib/reglas/caja";
import { centavos } from "@/lib/reglas/dinero";
import type { CuadreInput, ExternoInput } from "@/schemas/caja.schema";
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
    externos: a.caja.externos,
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

export async function agregarExterno(
  rol: Rol,
  nombre: string,
  dia: string,
  datosExterno: ExternoInput,
  ahora = new Date(),
): Promise<DiaCaja> {
  exigirPaola(rol);
  exigirDia(dia, ahora);
  almacen().caja.externos.push({
    id: `EX-${crypto.randomUUID()}`,
    dia,
    concepto: datosExterno.concepto,
    monto: datosExterno.monto,
    registradoPor: nombre,
  });
  return armarDia(datos(), dia);
}

export async function quitarExterno(
  rol: Rol,
  dia: string,
  id: string,
  ahora = new Date(),
): Promise<DiaCaja> {
  exigirPaola(rol);
  exigirDia(dia, ahora);
  const lista = almacen().caja.externos;
  const i = lista.findIndex((x) => x.id === id && x.dia === dia);
  if (i < 0) throw new ReglaNegocioError("Ese movimiento ya no existe");
  lista.splice(i, 1);
  return armarDia(datos(), dia);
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
  const actual = armarDia(datos(), dia);
  const esperado = esperadoEnCaja(cuadre.fondo, actual, cuadre.transferencias);
  almacen().caja.cuadres[dia] = {
    fondo: cuadre.fondo,
    contado: cuadre.contado,
    transferencias: cuadre.transferencias,
    esperado,
    diferencia: centavos(cuadre.contado - esperado),
    ...(cuadre.nota && { nota: cuadre.nota }),
    por: nombre,
    fecha: ahora.toISOString(),
  };
  return armarDia(datos(), dia);
}
