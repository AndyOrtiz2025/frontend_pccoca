import "server-only";
import type { Contrato } from "@/lib/datos/fuente";
import type * as Mock from "@/lib/datos/mock/api-recordatorios";
import { noConectado } from "./no-conectado";

/**
 * Recordatorios de Paola y Oscar, contra el backend.
 *
 * TODO(backend): cada función se reemplaza por su llamada real con `llamarBackend` (./cliente.ts)
 * cuando el backend tenga ese módulo. Mientras, responden 503 "todavía no está conectada".
 */
export const clientesParaRecordatorio: Contrato<typeof Mock.clientesParaRecordatorio> = noConectado(
  "clientesParaRecordatorio",
);
export const crearRecordatorio: Contrato<typeof Mock.crearRecordatorio> =
  noConectado("crearRecordatorio");
export const editarRecordatorio: Contrato<typeof Mock.editarRecordatorio> =
  noConectado("editarRecordatorio");
export const eliminarRecordatorio: Contrato<typeof Mock.eliminarRecordatorio> =
  noConectado("eliminarRecordatorio");
export const hechoRecordatorio: Contrato<typeof Mock.hechoRecordatorio> =
  noConectado("hechoRecordatorio");
export const obtenerRecordatorios: Contrato<typeof Mock.obtenerRecordatorios> =
  noConectado("obtenerRecordatorios");
export const posponerRecordatorio: Contrato<typeof Mock.posponerRecordatorio> =
  noConectado("posponerRecordatorio");
export const terminarRecordatorio: Contrato<typeof Mock.terminarRecordatorio> =
  noConectado("terminarRecordatorio");
