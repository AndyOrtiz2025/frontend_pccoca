/** Módulo del catálogo de trámites (SAT, CGC, RENAP, Otros… Paola puede crear más). */
export interface ModuloTramite {
  id: string;
  nombre: string;
  orden: number;
}

/**
 * Precio de un trámite o servicio. Algunos tienen rango ("según vehículo") o nota
 * ("Q 35.00 si es solo ratificación"). `monto: null` significa "Pendiente".
 */
export interface Precio {
  monto: number | null;
  montoMax?: number;
  nota?: string;
}

export interface Tramite {
  id: string;
  moduloId: string;
  nombre: string;
  requisitos: string[];
  precio: Precio;
  /** Desactivado: ya no le sale al empleado; los trámites en proceso siguen. Nunca se borra. */
  activo?: boolean;
  /**
   * Al terminarlo se entrega la tarjeta SAT (NIT, contraseña de Agencia Virtual y correo).
   * Ej. Recuperación de agencia virtual y Recuperación de contraseña.
   */
  tarjetaSat?: boolean;
}

/** Cada vez que cambia un precio del catálogo: quién, cuándo, de cuánto a cuánto. */
export interface CambioPrecio {
  fecha: string;
  por: string;
  antes: Precio;
  ahora: Precio;
}

/** Cambio de precio de un trámite (Paola). */
export interface CambioPrecioTramite extends CambioPrecio {
  tramiteId: string;
}

/** Cambio de precio de un servicio técnico (Oscar). */
export interface CambioPrecioServicio extends CambioPrecio {
  servicioId: string;
}

export const tramiteActivo = (t: Pick<Tramite, "activo">) => t.activo !== false;

export interface TramiteAdmin extends Tramite {
  /** Cambios de precio, el más reciente primero. */
  cambios: CambioPrecioTramite[];
}
