/** Cuadre de caja (solo Paola): lo que registró el sistema, con cuánto se abrió y cuánto se recaudó. */

/** Lo que el sistema registró ese día, separado por de dónde vino. */
export interface SistemaCaja {
  ventasPaola: number;
  ventasOscar: number;
  tramites: number;
  servicios: number;
  abonos: number;
  /** Lo que pagaron de más los clientes al cambiar en una devolución. */
  devoluciones: number;
  total: number;
  /** Parte pagada por transferencia (trámites de Paola): cuenta como ingreso, pero no está en la caja. */
  transferencias: number;
  /** Cuántas ventas, trámites y servicios entregados, abonos y diferencias hubo. */
  cantidades: {
    ventasPaola: number;
    ventasOscar: number;
    tramites: number;
    servicios: number;
    abonos: number;
    devoluciones: number;
  };
}

/** Cuánto movió cada empleado ese día (o ese mes). */
export interface EmpleadoCaja {
  nombre: string;
  ventas: number;
  /** Trámites y servicios cobrados. */
  tramites: number;
  abonos: number;
  devoluciones: number;
  total: number;
}

/** Dinero que salió de la caja para un adelanto de gasto. */
export interface SalidaCaja {
  concepto: string;
  monto: number;
  registradoPor: string;
}

export interface CuadreGuardado {
  /** Con cuánto abrió caja ese día. */
  fondo: number;
  /** Lo que se recaudó en caja al cerrar. */
  contado: number;
  transferencias: number;
  /** Con cuánto dijo que abriría al día siguiente. */
  aperturaManana?: number;
  /** fondo + sistema − salidas − transferencias. */
  esperado: number;
  /** Positiva: ingresos fuera del sistema (impresiones, copias…); negativa: faltante. */
  diferencia: number;
  nota?: string;
  por: string;
  fecha: string;
}

/** Trámite que Paola hizo por su cuenta y anotó como ya entregado ese día. */
export interface TramiteDePaola {
  id: string;
  nombre: string;
  cliente: string;
  monto: number;
  medio: "caja" | "transferencia";
}

export interface DiaCaja {
  /** AAAA-MM-DD */
  dia: string;
  sistema: SistemaCaja;
  porEmpleado: EmpleadoCaja[];
  salidas: SalidaCaja[];
  totalSalidas: number;
  /** Con cuánto dijo Paola que abriría hoy en el último cierre (si no dijo, con lo que abrió). */
  fondoSugerido: number;
  cuadre?: CuadreGuardado;
  /** Trámites que Paola hizo por su cuenta y anotó ya entregados ese día. */
  dePaola: TramiteDePaola[];
}

export interface ResumenDiaCaja {
  dia: string;
  sistema: number;
  salidas: number;
  /** Lo que entró ese día: recaudado − apertura + transferencias + salidas de caja. */
  entro?: number;
  diferencia?: number;
  cuadrado: boolean;
}

export interface MesCaja {
  /** AAAA-MM */
  mes: string;
  dias: ResumenDiaCaja[];
  totales: {
    ventasPaola: number;
    ventasOscar: number;
    tramites: number;
    servicios: number;
    abonos: number;
    devoluciones: number;
    /** Lo que sobró en los cuadres (impresiones, copias, internet…). */
    fueraDelSistema: number;
    faltantes: number;
    salidas: number;
    /** sistema + fuera del sistema − faltantes − salidas. */
    total: number;
  };
  diasSinCuadre: number;
  porEmpleado: EmpleadoCaja[];
}
