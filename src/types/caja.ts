/** Cuadre de caja (solo Paola): lo que registró el sistema, lo externo y lo que se contó. */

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

/** Dinero que entró y no se registró en el momento (impresiones, copias…): es del negocio. */
export interface MovimientoExterno {
  id: string;
  concepto: string;
  monto: number;
  registradoPor: string;
}

/** Dinero que salió de la caja para un adelanto de gasto. */
export interface SalidaCaja {
  concepto: string;
  monto: number;
  registradoPor: string;
}

export interface CuadreGuardado {
  /** Sencillo con el que empezó la caja. */
  fondo: number;
  /** Efectivo que se contó. */
  contado: number;
  transferencias: number;
  /** fondo + sistema + externos − salidas − transferencias. */
  esperado: number;
  /** Positiva: sobró; negativa: faltó. */
  diferencia: number;
  nota?: string;
  por: string;
  fecha: string;
}

export interface DiaCaja {
  /** AAAA-MM-DD */
  dia: string;
  sistema: SistemaCaja;
  porEmpleado: EmpleadoCaja[];
  externos: MovimientoExterno[];
  totalExternos: number;
  salidas: SalidaCaja[];
  totalSalidas: number;
  /** El sencillo del último cuadre, para no escribirlo cada día. */
  fondoSugerido: number;
  cuadre?: CuadreGuardado;
}

export interface ResumenDiaCaja {
  dia: string;
  sistema: number;
  externos: number;
  salidas: number;
  contado?: number;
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
    externos: number;
    salidas: number;
    total: number;
  };
  sobrantes: number;
  faltantes: number;
  diasSinCuadre: number;
  porEmpleado: EmpleadoCaja[];
}
