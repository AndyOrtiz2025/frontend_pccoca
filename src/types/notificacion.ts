export type TipoNotificacion =
  "listo" | "entendido" | "entrada" | "comentario" | "devolucion" | "agotado" | "recordatorio";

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
