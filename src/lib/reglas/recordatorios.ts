import type { Recordatorio, Repeticion } from "@/types/recordatorio";

/** Guatemala no cambia de horario: siempre UTC-6. */
const ZONA = "-06:00";
const HORA_MS = 3_600_000;

/** "2026-12-05T08:00" (hora de Guatemala) → ISO en UTC. */
export function localAIso(local: string): string {
  return new Date(`${local}:00${ZONA}`).toISOString();
}

/** ISO → "2026-12-05T08:00" en hora de Guatemala. */
export function isoALocal(iso: string): string {
  return new Date(new Date(iso).getTime() - 6 * HORA_MS).toISOString().slice(0, 16);
}

const diasDelMes = (anio: number, mes0: number) =>
  new Date(Date.UTC(anio, mes0 + 1, 0)).getUTCDate();
const dos = (n: number) => String(n).padStart(2, "0");

/**
 * Fecha de la vez número `n` (0 = la primera). Por mes o por año se cuenta desde la primera
 * fecha: si era el 31 y el mes no tiene 31, toca el último día del mes (y al siguiente vuelve al 31).
 */
export function fechaDeVez(inicio: string, repetir: Repeticion, n: number): string {
  const [fecha, hora] = inicio.split("T") as [string, string];
  const [a, m, d] = fecha.split("-").map(Number) as [number, number, number];
  if (repetir.unidad === "una_vez" || n === 0) return inicio;
  const paso = repetir.cada * n;
  if (repetir.unidad === "dias" || repetir.unidad === "semanas") {
    const dias = repetir.unidad === "dias" ? paso : paso * 7;
    const f = new Date(Date.UTC(a, m - 1, d + dias));
    return `${f.getUTCFullYear()}-${dos(f.getUTCMonth() + 1)}-${dos(f.getUTCDate())}T${hora}`;
  }
  const meses = repetir.unidad === "meses" ? paso : paso * 12;
  const total = m - 1 + meses;
  const anio = a + Math.floor(total / 12);
  const mes0 = ((total % 12) + 12) % 12;
  const dia = Math.min(d, diasDelMes(anio, mes0));
  return `${anio}-${dos(mes0 + 1)}-${dos(dia)}T${hora}`;
}

/** Cuándo toca la vez actual (ISO). */
export const proximaFecha = (r: Recordatorio) => localAIso(fechaDeVez(r.inicio, r.repetir, r.vez));

/** Desde cuándo avisa: la fecha que toca, o la hora a la que lo pospuso si es después. */
export function avisaDesde(r: Recordatorio): string {
  const proxima = proximaFecha(r);
  return r.pospuestoHasta && r.pospuestoHasta > proxima ? r.pospuestoHasta : proxima;
}

/** ¿Está avisando ahora? (activo, ya llegó la fecha y no está pospuesto). */
export function toca(r: Recordatorio, ahora = new Date()): boolean {
  return !r.terminado && avisaDesde(r) <= ahora.toISOString();
}

/**
 * Mientras no lo marque, vuelve a avisar cada `insistirHoras`. Devuelve qué aviso va (0, 1, 2…)
 * y desde cuándo: cada uno es una notificación nueva sin leer.
 */
export function insistencia(
  r: Recordatorio,
  ahora = new Date(),
): { numero: number; fecha: string } {
  const desde = new Date(avisaDesde(r)).getTime();
  const cada = r.insistirHoras * HORA_MS;
  const numero = Math.max(0, Math.floor((ahora.getTime() - desde) / cada));
  return { numero, fecha: new Date(desde + numero * cada).toISOString() };
}

/**
 * "Hecho": si era de una vez, se termina. Si se repite, pasa a la siguiente fecha que todavía no
 * llegó (si se atrasó varios meses, no avisa por los que ya pasaron).
 */
export function marcarHecho(r: Recordatorio, ahora = new Date()): Recordatorio {
  const fecha = ahora.toISOString();
  const base = { ...r, pospuestoHasta: undefined, ultimoHecho: fecha, actualizado: fecha };
  if (r.repetir.unidad === "una_vez") return { ...base, terminado: { fecha, motivo: "hecho" } };
  let vez = r.vez + 1;
  while (localAIso(fechaDeVez(r.inicio, r.repetir, vez)) <= fecha) vez++;
  return { ...base, vez };
}

const UNIDAD: Record<Exclude<Repeticion["unidad"], "una_vez">, [string, string]> = {
  dias: ["día", "días"],
  semanas: ["semana", "semanas"],
  meses: ["mes", "meses"],
  anios: ["año", "años"],
};

/** "Solo una vez", "Cada mes", "Cada 15 días"… */
export function textoRepeticion(r: Repeticion): string {
  if (r.unidad === "una_vez") return "Solo una vez";
  const [uno, varios] = UNIDAD[r.unidad];
  return r.cada === 1 ? `Cada ${uno}` : `Cada ${r.cada} ${varios}`;
}

/** "Te avisa cada día", "Te avisa cada 2 horas"… */
export function textoInsistir(horas: number): string {
  if (horas >= 24 && horas % 24 === 0)
    return horas === 24 ? "Te avisa cada día" : `Te avisa cada ${horas / 24} días`;
  return horas === 1 ? "Te avisa cada hora" : `Te avisa cada ${horas} horas`;
}

/** Opciones de "¿cada cuánto te insisto?" en horas. */
export const OPCIONES_INSISTIR = [1, 2, 3, 4, 6, 12, 24] as const;

/** "Recordarme después": en 1 hora, en 3 horas o mañana a las 8:00 a. m. */
export function horaPospuesta(opcion: "1h" | "3h" | "manana", ahora = new Date()): string {
  if (opcion === "1h") return new Date(ahora.getTime() + HORA_MS).toISOString();
  if (opcion === "3h") return new Date(ahora.getTime() + 3 * HORA_MS).toISOString();
  const hoy = isoALocal(ahora.toISOString()).slice(0, 10);
  const [a, m, d] = hoy.split("-").map(Number) as [number, number, number];
  const manana = new Date(Date.UTC(a, m - 1, d + 1));
  return localAIso(
    `${manana.getUTCFullYear()}-${dos(manana.getUTCMonth() + 1)}-${dos(manana.getUTCDate())}T08:00`,
  );
}
