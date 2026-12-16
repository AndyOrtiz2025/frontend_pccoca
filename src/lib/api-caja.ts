import "server-only";
import * as backend from "@/lib/datos/backend/api-caja";
import { conectar } from "@/lib/datos/fuente";
import * as mock from "@/lib/datos/mock/api-caja";

/**
 * Cuadre de caja (solo Paola).
 *
 * Es lo ÚNICO que usan las pantallas y las rutas /api. Según `USE_MOCKS`, cada función va a los
 * datos de prueba (`datos/mock/api-caja.ts`) o al backend (`datos/backend/api-caja.ts`): ver `datos/fuente.ts`.
 */
const funcion = conectar(mock, backend);

export const cuadrarCaja = funcion("cuadrarCaja");
export const obtenerDiaCaja = funcion("obtenerDiaCaja");
export const obtenerMesCaja = funcion("obtenerMesCaja");
export const crearTramitePaola = funcion("crearTramitePaola");
export const quitarTramitePaola = funcion("quitarTramitePaola");
