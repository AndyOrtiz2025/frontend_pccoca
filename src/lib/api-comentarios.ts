import "server-only";
import * as backend from "@/lib/datos/backend/api-comentarios";
import { conectar } from "@/lib/datos/fuente";
import * as mock from "@/lib/datos/mock/api-comentarios";

/**
 * Comentarios del empleado y block de notas de Paola y Oscar.
 *
 * Es lo ÚNICO que usan las pantallas y las rutas /api. Según `USE_MOCKS`, cada función va a los
 * datos de prueba (`datos/mock/api-comentarios.ts`) o al backend (`datos/backend/api-comentarios.ts`): ver `datos/fuente.ts`.
 */
const funcion = conectar(mock, backend);

export const borrarNota = funcion("borrarNota");
export const crearNota = funcion("crearNota");
export const editarNota = funcion("editarNota");
export const enviarComentario = funcion("enviarComentario");
export const marcarComentariosVistos = funcion("marcarComentariosVistos");
export const marcarEntendido = funcion("marcarEntendido");
export const obtenerBandejaComentarios = funcion("obtenerBandejaComentarios");
export const obtenerEnviados = funcion("obtenerEnviados");
export const obtenerNotas = funcion("obtenerNotas");
