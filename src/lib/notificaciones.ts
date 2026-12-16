import "server-only";
import * as backend from "@/lib/datos/backend/notificaciones";
import { conectar } from "@/lib/datos/fuente";
import * as mock from "@/lib/datos/mock/notificaciones";

/**
 * Notificaciones (campanita y pestaña Notificaciones).
 *
 * Es lo ÚNICO que usan las pantallas y las rutas /api. Según `USE_MOCKS`, cada función va a los
 * datos de prueba (`datos/mock/notificaciones.ts`) o al backend (`datos/backend/notificaciones.ts`): ver `datos/fuente.ts`.
 */
const funcion = conectar(mock, backend);

export const eliminarNotificaciones = funcion("eliminarNotificaciones");
export const listarNotificaciones = funcion("listarNotificaciones");
export const marcarNotificacionesLeidas = funcion("marcarNotificacionesLeidas");
export const todasLasNotificaciones = funcion("todasLasNotificaciones");
