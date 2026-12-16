import type { ArchivoAdjunto, Entrada, PagoEntrada } from "./entrada";
import type { EstadoProceso } from "./estados";
import type { TipoEquipo } from "./servicio";

export interface Cliente {
  nombre: string;
  telefono?: string;
}

/** Nota agregada a un trámite o servicio (ej. "dejó cargador y estuche"). */
export interface NotaProceso {
  id: string;
  autor: string;
  /** Usuario que la escribió: solo esa persona la puede editar. */
  usuario?: string;
  fecha: string;
  texto: string;
  /** La escribió el mostrador (Empleado) para Paola u Oscar. */
  delMostrador?: boolean;
  /** Cuándo se corrigió por última vez. */
  editada?: string;
}

/**
 * Cuánto se le cobra al cliente al entregar. Sale del catálogo (precio fijo u opción elegida)
 * o lo define Oscar/Paola después de revisar.
 */
export interface Cobro {
  total: number;
  /** Lo que el cliente ya dejó al registrar la entrada. */
  anticipo?: number;
  /** Ej. "Activación de Office · 1 año". */
  detalle?: string;
}

interface ProcesoBase {
  id: string;
  cliente: Cliente;
  fechaIngreso: string;
  estado: EstadoProceso;
  /** Cuándo pasó a "Listo para entregar" (para avisar a los empleados). */
  listoDesde?: string;
  notas: NotaProceso[];
  /** Entrada de la que salió, si se convirtió desde una (secciones 9.3.1 y 10.5). */
  entradaId?: string;
  /** Sin `cobro`: el responsable todavía no dice cuánto cobrar. */
  cobro?: Cobro;
  /**
   * Lo que se acordó en mostrador al recibirlo (cancelado, no cancelado o anticipo). Sirve para
   * calcular lo que falta cobrar cuando Paola u Oscar definen el precio después.
   */
  pagoEntrada?: PagoEntrada;
  /**
   * Cuándo y quién lo entregó. Al entregarse deja de mostrarse en todas las listas,
   * pero se conserva para los reportes y por si el cliente reclama.
   */
  entrega?: { fecha: string; entregadoPor: string };
  /** Paola u Oscar lo quitaron de su historial ("Vaciar historial"). Sigue contando en reportes. */
  archivado?: string;
  /** Archivos trabajados que Paola u Oscar dejan para entregar al cliente (el mostrador los ve). */
  archivosEntrega?: ArchivoEntrega[];
  /** "paola": lo registró ella (lo hizo por su cuenta, sin pasar por el mostrador). */
  origen?: "mostrador" | "paola";
  /** Lo que el cliente pagó por transferencia: no está en la caja (el cuadre lo descuenta). */
  transferido?: number;
  /** Lo que quedó debiendo al entregarlo: se cargó a su cuenta de Pendientes. */
  fiado?: number;
}

export interface ArchivoEntrega extends ArchivoAdjunto {
  subido: string;
  por: string;
}

/** Trámite en proceso que gestiona Paola (sección 9.3). */
export interface TramiteEnProceso extends ProcesoBase {
  tipo: "tramite";
  responsable: "paola";
  /** Sin id: Paola lo registró con un nombre que no está en el catálogo. */
  tramiteId?: string;
  tramiteNombre: string;
  /** El trámite del catálogo lleva tarjeta SAT (lo pone el servidor al listar). */
  llevaTarjetaSat?: boolean;
  /** Datos de la tarjeta que llenó Paola. Se guardan hasta que ella los borre. */
  tarjetaSat?: TarjetaSat;
}

/** Tarjeta que se le entrega al cliente con sus accesos de la SAT y de su correo. */
export interface TarjetaSat {
  nombre: string;
  nit: string;
  contrasenaAgencia: string;
  correo: string;
  contrasenaCorreo: string;
  fecha: string;
  por: string;
}

/** Servicio técnico en proceso que gestiona Oscar (sección 10.4). */
export interface ServicioEnProceso extends ProcesoBase {
  tipo: "servicio";
  responsable: "oscar";
  equipo: TipoEquipo;
  marcaModelo?: string;
  falla: string;
  accesorios: string[];
}

export type EnProceso = TramiteEnProceso | ServicioEnProceso;

export interface Historial {
  /** Entregados al cliente, los más recientes primero. */
  entregados: EnProceso[];
  /** Entradas descartadas en la bandeja. */
  descartadas: Entrada[];
  /** Última vez que se vació; `undefined` si nunca. */
  ultimoVaciado?: string;
}
