import "server-only";
import type { Rol } from "@/lib/auth/roles";
import { almacen } from "@/lib/mocks/store";
import { gastosDelMes, mesDe, reporteConAnterior } from "@/lib/reglas/reportes";
import type { GastoInput } from "@/schemas/reporte.schema";
import type { AdelantoInput } from "@/schemas/caja.schema";
import { diaDeGuatemala } from "@/lib/fechas";
import { centavos } from "@/lib/reglas/dinero";
import type { Dueno, GastoItem, ReporteMensual } from "@/types/reporte";
import { ReglaNegocioError, SinPermisoError } from "@/lib/errores";

// ─── Reportes mensuales (sección 15): cada quien el suyo ─────

function exigirDueno(rol: Rol): Dueno {
  if (rol !== "paola" && rol !== "oscar") throw new SinPermisoError();
  return rol;
}

/** No hay reporte de meses que todavía no llegan. */
function exigirMes(mes: string, ahora: Date) {
  if (mes > mesDe(ahora)) throw new ReglaNegocioError("Ese mes todavía no llega");
}

export async function obtenerReporte(
  rol: Rol,
  mes: string,
  ahora = new Date(),
): Promise<ReporteMensual> {
  const dueno = exigirDueno(rol);
  exigirMes(mes, ahora);
  const a = almacen();
  return structuredClone(
    reporteConAnterior(
      {
        productos: a.productos,
        comprobantes: a.comprobantes,
        costosVenta: a.costosVenta,
        devoluciones: a.devoluciones,
        cargos: a.cargos,
        pagos: a.pagos,
        costosCargo: a.costosCargo,
        movimientos: a.movimientos,
        procesos: a.procesos,
        reclamos: a.reclamos,
        compras: a.compras,
        proveedores: a.proveedores,
        gastos: a.gastos,
        externos: Object.entries(a.caja.cuadres)
          .filter(([, c]) => c.diferencia > 0)
          .map(([dia, c]) => ({ dia, monto: c.diferencia })),
      },
      dueno,
      mes,
    ),
  );
}

/** La lista del mes queda guardada al primer cambio (con los fijos copiados del mes anterior). */
function gastosEditables(dueno: Dueno, mes: string): GastoItem[] {
  const a = almacen();
  let registro = a.gastos.find((g) => g.dueno === dueno && g.mes === mes);
  if (!registro) {
    registro = { dueno, mes, items: gastosDelMes(a.gastos, dueno, mes) };
    a.gastos.push(registro);
  }
  return registro.items;
}

export async function agregarGasto(rol: Rol, datos: GastoInput, ahora = new Date()) {
  const dueno = exigirDueno(rol);
  exigirMes(datos.mes, ahora);
  const items = gastosEditables(dueno, datos.mes);
  if (items.length >= 40) throw new ReglaNegocioError("Máximo 40 gastos por mes");
  items.push({
    id: `GA-${crypto.randomUUID()}`,
    nombre: datos.nombre,
    monto: datos.monto,
    fijo: datos.fijo,
  });
}

export async function editarGasto(rol: Rol, id: string, datos: GastoInput, ahora = new Date()) {
  const dueno = exigirDueno(rol);
  exigirMes(datos.mes, ahora);
  const item = gastosEditables(dueno, datos.mes).find((i) => i.id === id);
  if (!item) throw new ReglaNegocioError("Ese gasto ya no existe");
  const adelantado = centavos((item.adelantos ?? []).reduce((t, x) => t + x.monto, 0));
  if (datos.monto < adelantado)
    throw new ReglaNegocioError(
      `Ya se adelantaron Q ${adelantado.toFixed(2)}: el total no puede ser menor`,
    );
  item.nombre = datos.nombre;
  item.monto = datos.monto;
  item.fijo = datos.fijo;
}

export async function quitarGasto(rol: Rol, id: string, mes: string, ahora = new Date()) {
  const dueno = exigirDueno(rol);
  exigirMes(mes, ahora);
  const items = gastosEditables(dueno, mes);
  const i = items.findIndex((x) => x.id === id);
  if (i < 0) throw new ReglaNegocioError("Ese gasto ya no existe");
  items.splice(i, 1);
}

// ─── Adelantos a un gasto del mes ─────

/** Un adelanto no puede pasar de lo que falta pagar del gasto. */
export async function agregarAdelanto(
  rol: Rol,
  nombre: string,
  id: string,
  datos: AdelantoInput,
  ahora = new Date(),
) {
  const dueno = exigirDueno(rol);
  exigirMes(datos.mes, ahora);
  const dia = datos.dia ?? diaDeGuatemala(ahora);
  if (dia > diaDeGuatemala(ahora)) throw new ReglaNegocioError("Ese día todavía no llega");
  const item = gastosEditables(dueno, datos.mes).find((i) => i.id === id);
  if (!item) throw new ReglaNegocioError("Ese gasto ya no existe");
  if (item.monto === 0) throw new ReglaNegocioError("Primero escribe cuánto es el gasto del mes");
  const queda = centavos(item.monto - (item.adelantos ?? []).reduce((t, x) => t + x.monto, 0));
  if (datos.monto > queda)
    throw new ReglaNegocioError(`Con este adelanto pasa del total: quedan Q ${queda.toFixed(2)}`);
  item.adelantos = [
    ...(item.adelantos ?? []),
    {
      id: `AD-${crypto.randomUUID()}`,
      dia,
      monto: datos.monto,
      deCaja: datos.deCaja,
      registradoPor: nombre,
    },
  ];
}

export async function quitarAdelanto(
  rol: Rol,
  id: string,
  adelantoId: string,
  mes: string,
  ahora = new Date(),
) {
  const dueno = exigirDueno(rol);
  exigirMes(mes, ahora);
  const item = gastosEditables(dueno, mes).find((i) => i.id === id);
  if (!item) throw new ReglaNegocioError("Ese gasto ya no existe");
  const antes = item.adelantos?.length ?? 0;
  item.adelantos = (item.adelantos ?? []).filter((x) => x.id !== adelantoId);
  if (item.adelantos.length === antes) throw new ReglaNegocioError("Ese adelanto ya no existe");
}
