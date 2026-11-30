/**
 * Protección CSRF: una página de otro sitio no puede usar la sesión de alguien para vender,
 * borrar o cambiar datos en PC Coca. La revisa el proxy en todas las rutas /api.
 *
 * Regla para POST, PATCH, PUT y DELETE:
 * - Si el navegador manda `Origin`, tiene que ser el de PC Coca (`null` nunca se acepta).
 * - Si no manda `Origin` pero sí `Sec-Fetch-Site`, tiene que ser `same-origin` (o `none`).
 * - Sin ninguna de las dos no es un navegador (pruebas, curl, el propio servidor): pasa, porque
 *   el ataque CSRF necesita un navegador que mande la cookie solo. La sesión se sigue exigiendo.
 * GET, HEAD y OPTIONS no cambian nada y siempre pasan.
 */

const METODOS_SEGUROS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Origen http(s) de una URL, o null si no es válida, usa otro esquema o es opaca. */
function origenHttp(valor: string | undefined | null): string | null {
  if (!valor) return null;
  try {
    const url = new URL(valor);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.origin === "null" ? null : url.origin;
  } catch {
    return null;
  }
}

/**
 * Origen público de PC Coca. Detrás de un proxy (producción), la petición llega con la URL interna,
 * así que se fija con `APP_ORIGIN`; sin ella (desarrollo), se usa la de la propia petición.
 */
export function origenEsperado(urlPeticion: string, appOrigin = process.env.APP_ORIGIN) {
  return origenHttp(appOrigin) ?? origenHttp(urlPeticion);
}

export function origenPermitido(
  metodo: string,
  cabeceras: { get(nombre: string): string | null },
  urlPeticion: string,
  appOrigin = process.env.APP_ORIGIN,
): boolean {
  if (METODOS_SEGUROS.has(metodo.toUpperCase())) return true;
  const origen = cabeceras.get("origin");
  if (origen !== null) {
    const esperado = origenEsperado(urlPeticion, appOrigin);
    return esperado !== null && origen !== "null" && origen === esperado;
  }
  const sitio = cabeceras.get("sec-fetch-site");
  if (sitio !== null) return sitio === "same-origin" || sitio === "none";
  return true;
}

export const MENSAJE_ORIGEN_NO_PERMITIDO = "Origen no permitido";
