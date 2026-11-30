import "server-only";
import * as backend from "@/lib/datos/backend/api-servicios";
import { conectar } from "@/lib/datos/fuente";
import * as mock from "@/lib/datos/mock/api-servicios";

/**
 * Catálogo de servicios técnicos de Oscar.
 *
 * Es lo ÚNICO que usan las pantallas y las rutas /api. Según `USE_MOCKS`, cada función va a los
 * datos de prueba (`datos/mock/api-servicios.ts`) o al backend (`datos/backend/api-servicios.ts`): ver `datos/fuente.ts`.
 */
const funcion = conectar(mock, backend);

export const cambiarActivoServicio = funcion("cambiarActivoServicio");
export const crearServicio = funcion("crearServicio");
export const editarServicio = funcion("editarServicio");
export const obtenerServiciosAdmin = funcion("obtenerServiciosAdmin");
