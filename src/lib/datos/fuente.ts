import "server-only";

/**
 * De dónde salen los datos: los de prueba (en memoria) o el backend.
 *
 * `USE_MOCKS=false` en el .env.local usa el backend; cualquier otro valor, o si no está, usa los
 * datos de prueba (es lo seguro: así funcionan `npm run dev`, las pruebas y las E2E).
 * Se lee en cada llamada, no al cargar el módulo, para que las pruebas puedan cambiarlo.
 */
export function usarMocks(): boolean {
  return process.env.USE_MOCKS !== "false";
}

/**
 * Rutas /api/e2e/* (reiniciar datos, último enlace de recuperar contraseña): solo existen con
 * `E2E=1` Y con los datos de prueba. Con el backend conectado responden 404 aunque alguien deje
 * `E2E=1` puesto por error.
 */
export function rutasDePruebaActivas(): boolean {
  return process.env.E2E === "1" && usarMocks();
}

/**
 * La forma de una función de datos vista desde fuera: los mismos parámetros y siempre una promesa
 * (contra el backend todo es asíncrono, aunque el dato de prueba se calcule al instante).
 */
export type Contrato<F> = F extends (...args: infer A) => infer R
  ? (...args: A) => Promise<Awaited<R>>
  : never;

/** Las funciones `K` del módulo de prueba `M`, con la forma que debe cumplir el backend. */
export type ContratoDe<M, K extends keyof M> = { [P in K]: Contrato<M[P]> };

/**
 * Une la versión de prueba y la del backend de un módulo. Devuelve `funcion(nombre)`, que arma la
 * función pública: cada vez que se llama, usa la fuente que toque.
 *
 * TypeScript revisa que el backend tenga TODAS las funciones que se publican y con la misma forma
 * que las de prueba; si falta una o cambia, el build falla.
 */
export function conectar<M, K extends keyof M>(mock: M, backend: ContratoDe<M, K>) {
  return function funcion<P extends K>(nombre: P): Contrato<M[P]> {
    const llamar = async (...args: unknown[]) => {
      const f = (usarMocks() ? mock[nombre] : backend[nombre]) as (...a: unknown[]) => unknown;
      return f(...args);
    };
    return llamar as Contrato<M[P]>;
  };
}
