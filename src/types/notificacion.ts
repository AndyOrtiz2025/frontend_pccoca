export type TipoNotificacion =
  | "listo"
  | "entendido"
  | "entrada"
  | "comentario"
  | "devolucion"
  | "agotado"
  | "recordatorio"
  /** Cajas en bodega: hay que abrir, o ya no quedan y hay que pedir. */
  | "caja"
  /** Entró solo un precio programado. */
  | "precio"
  /** El mostrador dejó una nota en un trámite o servicio. */
  | "nota";

export interface Notificacion {
  id: string;
  tipo: TipoNotificacion;
  titulo: string;
  detalle?: string;
  fecha: string;
  /** A dónde lleva al tocarla (sin esto solo se marca como leída). */
  href?: string;
  leida: boolean;
}

/**
 * Limpieza automática para no acumular basura: las no leídas se borran solas al mes y las
 * leídas a los 15 días de leerlas.
 */
export const DIAS_NO_LEIDAS = 30;
export const DIAS_LEIDAS = 15;
