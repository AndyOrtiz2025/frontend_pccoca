import "server-only";
import type { Rol } from "@/lib/auth/roles";
import { formatFechaHora } from "@/lib/fechas";
import { almacen } from "@/lib/mocks/store";
import {
  horaPospuesta,
  localAIso,
  marcarHecho,
  proximaFecha,
  toca,
} from "@/lib/reglas/recordatorios";
import type { PosponerInput, RecordatorioInput } from "@/schemas/recordatorio.schema";
import type { ListaRecordatorios, Recordatorio, RecordatorioVista } from "@/types/recordatorio";
import { ReglaNegocioError, SinPermisoError } from "@/lib/errores";

type Dueno = Recordatorio["dueno"];

/** Los terminados se guardan un mes para consultarlos; después se borran solos. */
const DIAS_TERMINADOS = 30;

function exigirDueno(rol: Rol): Dueno {
  if (rol !== "paola" && rol !== "oscar") throw new SinPermisoError();
  return rol;
}

/** Solo los suyos: Oscar no ve ni toca los de Paola, ni al revés. */
function buscar(rol: Rol, id: string): Recordatorio {
  const dueno = exigirDueno(rol);
  const r = almacen().recordatorios.find((x) => x.id === id && x.dueno === dueno);
  if (!r) throw new ReglaNegocioError("Ese recordatorio no existe");
  return r;
}

function activo(rol: Rol, id: string): Recordatorio {
  const r = buscar(rol, id);
  if (r.terminado) throw new ReglaNegocioError("Ese recordatorio ya está terminado");
  return r;
}

function reemplazar(nuevo: Recordatorio) {
  const a = almacen();
  a.recordatorios = a.recordatorios.map((r) => (r.id === nuevo.id ? nuevo : r));
}

function aVista(r: Recordatorio, ahora: Date): RecordatorioVista {
  const cliente = r.clienteId ? almacen().clientes.find((c) => c.id === r.clienteId) : undefined;
  const proxima = proximaFecha(r);
  return {
    ...structuredClone(r),
    proxima,
    llego: !r.terminado && proxima <= ahora.toISOString(),
    toca: toca(r, ahora),
    ...(cliente && { clienteNombre: cliente.nombre }),
  };
}

/** El cliente frecuente es de Paola: solo ella lo puede ligar, y tiene que existir y estar activo. */
function clienteValido(dueno: Dueno, clienteId?: string): string | undefined {
  if (!clienteId) return undefined;
  if (dueno !== "paola") throw new SinPermisoError();
  const c = almacen().clientes.find((x) => x.id === clienteId);
  if (!c?.activo) throw new ReglaNegocioError("Ese cliente no existe o está desactivado");
  return c.id;
}

function datosDe(dueno: Dueno, d: RecordatorioInput) {
  return {
    titulo: d.titulo,
    nota: d.nota,
    clienteId: clienteValido(dueno, d.clienteId),
    inicio: `${d.fecha}T${d.hora}`,
    repetir: d.repetir.unidad === "una_vez" ? { unidad: "una_vez" as const, cada: 1 } : d.repetir,
    insistirHoras: d.insistirHoras,
  };
}

export async function obtenerRecordatorios(
  rol: Rol,
  ahora = new Date(),
): Promise<ListaRecordatorios> {
  const dueno = exigirDueno(rol);
  const a = almacen();
  // Limpieza: lo terminado hace más de un mes ya no se guarda.
  const desde = new Date(ahora.getTime() - DIAS_TERMINADOS * 86_400_000).toISOString();
  a.recordatorios = a.recordatorios.filter((r) => !r.terminado || r.terminado.fecha >= desde);
  const mios = a.recordatorios.filter((r) => r.dueno === dueno).map((r) => aVista(r, ahora));
  return {
    activos: mios
      .filter((r) => !r.terminado)
      .sort((x, y) => Number(y.toca) - Number(x.toca) || x.proxima.localeCompare(y.proxima)),
    terminados: mios
      .filter((r) => r.terminado)
      .sort((x, y) => y.terminado!.fecha.localeCompare(x.terminado!.fecha)),
  };
}

/** Los que están avisando ahora (contador del menú y Dashboard). */
export function recordatoriosQueTocan(rol: Rol, ahora = new Date()): RecordatorioVista[] {
  if (rol !== "paola" && rol !== "oscar") return [];
  return almacen()
    .recordatorios.filter((r) => r.dueno === rol && toca(r, ahora))
    .map((r) => aVista(r, ahora))
    .sort((x, y) => x.proxima.localeCompare(y.proxima));
}

export async function crearRecordatorio(
  rol: Rol,
  datos: RecordatorioInput,
  ahora = new Date(),
): Promise<RecordatorioVista> {
  const dueno = exigirDueno(rol);
  const fecha = ahora.toISOString();
  const r: Recordatorio = {
    id: `rec-${crypto.randomUUID()}`,
    dueno,
    ...datosDe(dueno, datos),
    vez: 0,
    creado: fecha,
    actualizado: fecha,
  };
  almacen().recordatorios.push(r);
  return aVista(r, ahora);
}

/** Editar empieza de nuevo desde la fecha elegida (se quita lo pospuesto). */
export async function editarRecordatorio(
  rol: Rol,
  id: string,
  datos: RecordatorioInput,
  ahora = new Date(),
): Promise<RecordatorioVista> {
  const r = activo(rol, id);
  const nuevo: Recordatorio = {
    ...r,
    ...datosDe(r.dueno, datos),
    vez: 0,
    pospuestoHasta: undefined,
    actualizado: ahora.toISOString(),
  };
  reemplazar(nuevo);
  return aVista(nuevo, ahora);
}

/**
 * "Hecho" (solo cuando ya llegó la fecha): de una vez se termina; si se repite, pasa a la
 * siguiente fecha.
 */
export async function hechoRecordatorio(
  rol: Rol,
  id: string,
  ahora = new Date(),
): Promise<RecordatorioVista> {
  const r = activo(rol, id);
  // Se respetan los tiempos: no se puede adelantar a la siguiente vez antes de que llegue la fecha.
  const proxima = proximaFecha(r);
  if (proxima > ahora.toISOString())
    throw new ReglaNegocioError(
      `Todavía no llega la fecha (${formatFechaHora(proxima)}): no se puede marcar como hecho`,
    );
  const nuevo = marcarHecho(r, ahora);
  reemplazar(nuevo);
  return aVista(nuevo, ahora);
}

/** "Recordarme después": en 1 hora, en 3 horas, mañana a las 8:00 a. m. u otra fecha. */
export async function posponerRecordatorio(
  rol: Rol,
  id: string,
  datos: PosponerInput,
  ahora = new Date(),
): Promise<RecordatorioVista> {
  const r = activo(rol, id);
  const hasta =
    "opcion" in datos
      ? horaPospuesta(datos.opcion, ahora)
      : localAIso(`${datos.fecha}T${datos.hora}`);
  if (hasta <= ahora.toISOString())
    throw new ReglaNegocioError("Elige una fecha y hora que todavía no haya pasado");
  const nuevo = { ...r, pospuestoHasta: hasta, actualizado: ahora.toISOString() };
  reemplazar(nuevo);
  return aVista(nuevo, ahora);
}

/** "Terminar": ya no se repite ni avisa más. */
export async function terminarRecordatorio(rol: Rol, id: string, ahora = new Date()) {
  const r = activo(rol, id);
  const fecha = ahora.toISOString();
  reemplazar({ ...r, terminado: { fecha, motivo: "terminado" }, actualizado: fecha });
}

/** Eliminar uno terminado (los activos primero se terminan). */
export async function eliminarRecordatorio(rol: Rol, id: string) {
  const r = buscar(rol, id);
  if (!r.terminado) throw new ReglaNegocioError("Primero termina el recordatorio");
  const a = almacen();
  a.recordatorios = a.recordatorios.filter((x) => x.id !== r.id);
}

/** "Vaciar terminados": quita de una vez todos los terminados de quien entra. */
export async function vaciarRecordatoriosTerminados(rol: Rol): Promise<number> {
  const dueno = exigirDueno(rol);
  const a = almacen();
  const antes = a.recordatorios.length;
  a.recordatorios = a.recordatorios.filter((r) => r.dueno !== dueno || !r.terminado);
  return antes - a.recordatorios.length;
}

/** Clientes frecuentes activos para ligar (solo Paola; a Oscar no le llegan). */
export function clientesParaRecordatorio(rol: Rol): { id: string; nombre: string }[] {
  if (rol !== "paola") return [];
  return almacen()
    .clientes.filter((c) => c.activo)
    .map((c) => ({ id: c.id, nombre: c.nombre }))
    .sort((x, y) => x.nombre.localeCompare(y.nombre, "es"));
}
