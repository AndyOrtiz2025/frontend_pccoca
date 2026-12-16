/** Cada cuánto se repite: "una_vez", o cada N días, semanas, meses o años. */
export type UnidadRepeticion = "una_vez" | "dias" | "semanas" | "meses" | "anios";

export interface Repeticion {
  unidad: UnidadRepeticion;
  /** Cada cuántos (1 = cada día, cada mes…). En "una_vez" no se usa. */
  cada: number;
}

/**
 * Recordatorio de Paola u Oscar (cada quien los suyos). Cuando toca, avisa en la campanita, en la
 * pestaña de Notificaciones y en el Dashboard, y sigue insistiendo hasta que lo marque.
 */
export interface Recordatorio {
  id: string;
  dueno: "paola" | "oscar";
  titulo: string;
  nota?: string;
  /** Cliente frecuente ligado (solo Paola). */
  clienteId?: string;
  /** Primera vez, en hora de Guatemala: "2026-12-05T08:00". Las siguientes se cuentan desde aquí. */
  inicio: string;
  repetir: Repeticion;
  /** Mientras no lo marque, cada cuántas horas vuelve a avisar (24 = cada día). */
  insistirHoras: number;
  /** Cuántas veces ya se marcó "Hecho": la que toca es la número `vez`. */
  vez: number;
  /** "Recordarme después": no avisa antes de esta hora (ISO). */
  pospuestoHasta?: string;
  /** Terminado: ya no se repite ni avisa (por "Terminar" o por "Hecho" si era de una vez). */
  terminado?: { fecha: string; motivo: "hecho" | "terminado" };
  ultimoHecho?: string;
  creado: string;
  actualizado: string;
}

/** Lo que ve la pantalla: con la próxima fecha ya calculada y el nombre del cliente. */
export interface RecordatorioVista extends Recordatorio {
  /** Cuándo toca la vez actual (ISO). */
  proxima: string;
  /** Ya llegó la fecha de la vez actual (aunque esté pospuesto): ya se puede marcar "Hecho". */
  llego: boolean;
  /** Ya toca y no está pospuesto: está avisando. */
  toca: boolean;
  clienteNombre?: string;
}

export interface ListaRecordatorios {
  /** Primero los que ya tocan; luego por fecha. */
  activos: RecordatorioVista[];
  /** Los terminados del último mes, los más recientes primero. */
  terminados: RecordatorioVista[];
}
