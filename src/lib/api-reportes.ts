import "server-only";
import * as backend from "@/lib/datos/backend/api-reportes";
import { conectar } from "@/lib/datos/fuente";
import * as mock from "@/lib/datos/mock/api-reportes";

/**
 * Reportes mensuales y gastos.
 *
 * Es lo ÚNICO que usan las pantallas y las rutas /api. Según `USE_MOCKS`, cada función va a los
 * datos de prueba (`datos/mock/api-reportes.ts`) o al backend (`datos/backend/api-reportes.ts`): ver `datos/fuente.ts`.
 */
const funcion = conectar(mock, backend);

export const agregarGasto = funcion("agregarGasto");
export const editarGasto = funcion("editarGasto");
export const obtenerReporte = funcion("obtenerReporte");
export const quitarGasto = funcion("quitarGasto");
export const agregarAdelanto = funcion("agregarAdelanto");
export const quitarAdelanto = funcion("quitarAdelanto");
