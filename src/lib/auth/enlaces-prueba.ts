import "server-only";

/**
 * Solo para las pruebas end-to-end (E2E=1): guarda el último enlace de "Olvidé mi contraseña",
 * porque sin backend no hay correo de donde sacarlo. Fuera de las pruebas no guarda nada.
 */
let ultimo: string | null = null;

export function guardarUltimoEnlace(enlace: string) {
  if (process.env.E2E === "1") ultimo = enlace;
}

export function ultimoEnlace(): string | null {
  return process.env.E2E === "1" ? ultimo : null;
}
