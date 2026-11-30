import "server-only";
import * as backend from "@/lib/datos/backend/api-dashboard";
import { conectar } from "@/lib/datos/fuente";
import * as mock from "@/lib/datos/mock/api-dashboard";

/**
 * Dashboard de Paola y Oscar.
 *
 * Es lo ÚNICO que usan las pantallas y las rutas /api. Según `USE_MOCKS`, cada función va a los
 * datos de prueba (`datos/mock/api-dashboard.ts`) o al backend (`datos/backend/api-dashboard.ts`): ver `datos/fuente.ts`.
 */
const funcion = conectar(mock, backend);

export const obtenerDashboard = funcion("obtenerDashboard");
