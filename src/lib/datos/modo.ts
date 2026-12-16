/**
 * De dónde salen los datos: los de prueba (en memoria) o el backend. Sin "server-only" para que
 * también lo use el proxy (revisión rápida de la cookie).
 * - `USE_MOCKS=true`: datos de prueba. `USE_MOCKS=false`: el backend.
 * - Sin ponerlo: en desarrollo y pruebas, datos de prueba; en producción (`next start`), el
 *   backend. Así un servidor nunca arranca con datos falsos y la contraseña de prueba por olvido.
 * Se lee en cada llamada, no al cargar el módulo, para que las pruebas puedan cambiarlo.
 */
export function usarMocks(): boolean {
  const valor = process.env.USE_MOCKS?.trim().toLowerCase();
  if (valor === "true") return true;
  if (valor === "false") return false;
  return process.env.NODE_ENV !== "production";
}
