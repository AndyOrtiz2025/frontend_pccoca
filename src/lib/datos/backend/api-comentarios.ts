import "server-only";
import type { Contrato } from "@/lib/datos/fuente";
import type * as Mock from "@/lib/datos/mock/api-comentarios";
import { noConectado } from "./no-conectado";

/**
 * Comentarios del empleado y block de notas de Paola y Oscar, contra el backend.
 *
 * TODO(backend): cada función se reemplaza por su llamada real con `llamarBackend` (./cliente.ts)
 * cuando el backend tenga ese módulo. Mientras, responden 503 "todavía no está conectada".
 */
export const borrarNota: Contrato<typeof Mock.borrarNota> = noConectado("borrarNota");
export const crearNota: Contrato<typeof Mock.crearNota> = noConectado("crearNota");
export const editarNota: Contrato<typeof Mock.editarNota> = noConectado("editarNota");
export const enviarComentario: Contrato<typeof Mock.enviarComentario> =
  noConectado("enviarComentario");
export const marcarComentariosVistos: Contrato<typeof Mock.marcarComentariosVistos> =
  noConectado("marcarComentariosVistos");
export const marcarEntendido: Contrato<typeof Mock.marcarEntendido> =
  noConectado("marcarEntendido");
export const obtenerBandejaComentarios: Contrato<typeof Mock.obtenerBandejaComentarios> =
  noConectado("obtenerBandejaComentarios");
export const obtenerEnviados: Contrato<typeof Mock.obtenerEnviados> =
  noConectado("obtenerEnviados");
export const obtenerNotas: Contrato<typeof Mock.obtenerNotas> = noConectado("obtenerNotas");
