import "server-only";
import { ipDeLaCabecera } from "@/lib/auth/ip";
import { cookies, headers } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { COOKIE_SESION } from "@/lib/auth/session";
import { claveEnCurso } from "@/lib/idempotencia";

/**
 * Cliente del servidor de Next.js hacia el backend (patrón BFF). El navegador nunca llama al
 * backend ni ve su URL ni el token: todo pasa por aquí.
 *
 * - Manda el JWT de la cookie HttpOnly como `Authorization: Bearer`.
 * - Si el backend no responde o falla (5xx): 503 con un mensaje genérico, sin detalles internos.
 * - Traduce el error del backend (`{ message, code, fields }`) a lo que ya entienden las pantallas:
 *   `ErrorBackend` → `respuestaDeError` lo convierte en `{ error, campo }` con el mismo código.
 */

/** Prefijo de las rutas del backend (Spring Boot): `/api/v1/ventas`, `/api/v1/productos`… */
export const PREFIJO_BACKEND = "/api/v1";

export const MENSAJE_NO_DISPONIBLE =
  "El servicio no está disponible en este momento. Intenta más tarde.";

/** Mensaje por código cuando el backend no manda uno (o no se debe mostrar el suyo). */
const MENSAJE_POR_CODIGO: Record<number, string> = {
  400: "Revisa los datos e intenta de nuevo.",
  401: "Tu sesión terminó. Vuelve a iniciar sesión.",
  403: "No tienes permiso para hacer esto",
  404: "No se encontró lo que buscas.",
  409: "No se pudo completar la operación.",
  429: "Demasiados intentos. Espera unos minutos e intenta de nuevo.",
};

/** Error que viene del backend (o de no poder hablar con él), con el código HTTP para responder. */
export class ErrorBackend extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** Campo del formulario que falló (400 de validación). */
    readonly campo?: string,
    /** Código estable del backend (ej. "VALIDATION_ERROR", "NOMBRE_PARECIDO"). */
    readonly codigo?: string,
    /** El cuerpo completo del error, por si trae más datos (ej. `parecidos` del 409 de nombres). */
    readonly datos?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "ErrorBackend";
  }
}

export interface OpcionesBackend {
  metodo?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  /** Objeto (se manda como JSON) o FormData (archivos, se manda tal cual). */
  cuerpo?: unknown;
  /** Parámetros de la URL; los `undefined` se omiten. */
  consulta?: Record<string, string | number | boolean | undefined>;
  /** Para no registrar dos veces lo mismo (ventas, compras, devoluciones, abonos, pagos). */
  claveIdempotencia?: string;
  /** Rutas públicas (iniciar sesión, recuperar contraseña): no se manda token. */
  sinSesion?: boolean;
}

/** URL base del backend, sin "/" al final; null si no está configurada. Se lee en cada llamada. */
function urlBase(): string | null {
  const url = process.env.BACKEND_URL?.trim();
  return url ? url.replace(/\/+$/, "") : null;
}

/** IP del usuario (última de X-Forwarded-For), para el límite de intentos del backend. */
async function ipDelUsuario(): Promise<string | null> {
  try {
    return ipDeLaCabecera((await headers()).get("x-forwarded-for"));
  } catch (e) {
    // Next avisa así que la página depende de la petición: hay que dejarlo pasar.
    unstable_rethrow(e);
    return null; // fuera de una petición (no debería pasar en producción)
  }
}

async function tokenDeSesion(): Promise<string | undefined> {
  try {
    return (await cookies()).get(COOKIE_SESION)?.value;
  } catch (e) {
    unstable_rethrow(e);
    return undefined;
  }
}

function armarUrl(base: string, ruta: string, consulta?: OpcionesBackend["consulta"]): string {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(consulta ?? {}))
    if (v !== undefined) params.set(k, String(v));
  const q = params.toString();
  return `${base}${PREFIJO_BACKEND}${ruta}${q ? `?${q}` : ""}`;
}

const esObjeto = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * Convierte una respuesta con error del backend en `ErrorBackend`.
 * - 5xx: mismo código, mensaje genérico (nunca la traza ni la excepción).
 * - 4xx: su `message` (o `error` si no hay), y el primer campo de `fields` como `campo`.
 */
export async function errorDeRespuesta(res: Response): Promise<ErrorBackend> {
  if (res.status >= 500) return new ErrorBackend(res.status, MENSAJE_NO_DISPONIBLE);
  const generico = MENSAJE_POR_CODIGO[res.status] ?? "No se pudo completar la solicitud.";
  let cuerpo: unknown = null;
  try {
    cuerpo = await res.json();
  } catch {
    // sin cuerpo o no es JSON: queda el mensaje genérico
  }
  if (!esObjeto(cuerpo)) return new ErrorBackend(res.status, generico);
  const texto = (v: unknown) => (typeof v === "string" && v.trim() ? v : undefined);
  const campos = esObjeto(cuerpo.fields)
    ? Object.entries(cuerpo.fields).filter(([, v]) => typeof v === "string")
    : [];
  const [campo, mensajeCampo] = (campos[0] ?? []) as [string | undefined, string | undefined];
  return new ErrorBackend(
    res.status,
    // En validación, el mensaje del campo es el que le sirve a la persona.
    texto(mensajeCampo) ?? texto(cuerpo.message) ?? texto(cuerpo.error) ?? generico,
    campo,
    texto(cuerpo.code),
    cuerpo,
  );
}

/** Hace la petición al backend con el token, la IP y la clave de idempotencia. Lanza si falla. */
async function pedirAlBackend(ruta: string, opciones: OpcionesBackend): Promise<Response> {
  // Primero lo de la petición (IP y cookie): así Next sabe que la página se arma en cada visita
  // y nunca guarda datos del backend al compilar.
  const cabeceras: Record<string, string> = { Accept: "application/json" };
  const ip = await ipDelUsuario();
  if (ip) cabeceras["X-Forwarded-For"] = ip;
  // La de la operación en curso (sinRepetir) si no se pasa una a mano; nunca en una lectura.
  const clave = opciones.claveIdempotencia ?? claveEnCurso();
  if (clave && (opciones.metodo ?? "GET") !== "GET") cabeceras["Idempotency-Key"] = clave;
  if (!opciones.sinSesion) {
    const token = await tokenDeSesion();
    if (token) cabeceras.Authorization = `Bearer ${token}`;
  }
  const base = urlBase();
  if (!base) throw new ErrorBackend(503, MENSAJE_NO_DISPONIBLE, undefined, "SIN_BACKEND_URL");

  let cuerpo: BodyInit | undefined;
  if (opciones.cuerpo instanceof FormData) cuerpo = opciones.cuerpo;
  else if (opciones.cuerpo !== undefined) {
    cuerpo = JSON.stringify(opciones.cuerpo);
    cabeceras["Content-Type"] = "application/json";
  }

  let res: Response;
  try {
    res = await fetch(armarUrl(base, ruta, opciones.consulta), {
      method: opciones.metodo ?? "GET",
      headers: cabeceras,
      body: cuerpo,
      cache: "no-store",
    });
  } catch {
    throw new ErrorBackend(503, MENSAJE_NO_DISPONIBLE, undefined, "SIN_CONEXION");
  }
  if (!res.ok) throw await errorDeRespuesta(res);
  return res;
}

/**
 * Llama al backend y devuelve el JSON de la respuesta (o `undefined` si es 204).
 * Lanza `ErrorBackend` si no está configurado, no responde o responde con error.
 */
export async function llamarBackend<T>(ruta: string, opciones: OpcionesBackend = {}): Promise<T> {
  const res = await pedirAlBackend(ruta, opciones);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/**
 * Un archivo del backend (ej. la foto de un producto o un documento): sus bytes, su tipo real y,
 * si lo manda, el nombre original (cabecera X-Nombre-Archivo).
 */
export async function llamarBackendArchivo(
  ruta: string,
): Promise<{ tipo: string; datos: Uint8Array; nombre?: string }> {
  const res = await pedirAlBackend(ruta, {});
  const nombre = res.headers.get("x-nombre-archivo");
  return {
    tipo: res.headers.get("content-type") ?? "application/octet-stream",
    datos: new Uint8Array(await res.arrayBuffer()),
    ...(nombre && { nombre: decodeURIComponent(nombre) }),
  };
}
