import "server-only";
import * as backend from "@/lib/datos/backend/api-inventario";
import { conectar } from "@/lib/datos/fuente";
import * as mock from "@/lib/datos/mock/api-inventario";

/**
 * Inventario: valor a costo y a precio, stock bajo y mermas.
 *
 * Es lo ÚNICO que usan las pantallas y las rutas /api. Según `USE_MOCKS`, cada función va a los
 * datos de prueba (`datos/mock/api-inventario.ts`) o al backend (`datos/backend/api-inventario.ts`): ver `datos/fuente.ts`.
 */
const funcion = conectar(mock, backend);

export const obtenerInventario = funcion("obtenerInventario");
