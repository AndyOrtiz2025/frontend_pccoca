import "server-only";
import * as backend from "@/lib/datos/backend/api-recordatorios";
import { conectar } from "@/lib/datos/fuente";
import * as mock from "@/lib/datos/mock/api-recordatorios";

/**
 * Recordatorios de Paola y Oscar.
 *
 * Es lo ÚNICO que usan las pantallas y las rutas /api. Según `USE_MOCKS`, cada función va a los
 * datos de prueba (`datos/mock/api-recordatorios.ts`) o al backend (`datos/backend/api-recordatorios.ts`): ver `datos/fuente.ts`.
 */
const funcion = conectar(mock, backend);

export const clientesParaRecordatorio = funcion("clientesParaRecordatorio");
export const crearRecordatorio = funcion("crearRecordatorio");
export const editarRecordatorio = funcion("editarRecordatorio");
export const eliminarRecordatorio = funcion("eliminarRecordatorio");
export const hechoRecordatorio = funcion("hechoRecordatorio");
export const obtenerRecordatorios = funcion("obtenerRecordatorios");
export const posponerRecordatorio = funcion("posponerRecordatorio");
export const terminarRecordatorio = funcion("terminarRecordatorio");
export const vaciarRecordatoriosTerminados = funcion("vaciarRecordatoriosTerminados");
