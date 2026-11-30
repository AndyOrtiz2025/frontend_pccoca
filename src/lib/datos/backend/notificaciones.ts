import "server-only";
import type { Contrato } from "@/lib/datos/fuente";
import type * as Mock from "@/lib/datos/mock/notificaciones";
import { noConectado } from "./no-conectado";

/**
 * Notificaciones (campanita y pestaña Notificaciones), contra el backend.
 *
 * TODO(backend): cada función se reemplaza por su llamada real con `llamarBackend` (./cliente.ts)
 * cuando el backend tenga ese módulo. Mientras, responden 503 "todavía no está conectada".
 */
export const eliminarNotificaciones: Contrato<typeof Mock.eliminarNotificaciones> =
  noConectado("eliminarNotificaciones");
export const listarNotificaciones: Contrato<typeof Mock.listarNotificaciones> =
  noConectado("listarNotificaciones");
export const marcarNotificacionesLeidas: Contrato<typeof Mock.marcarNotificacionesLeidas> =
  noConectado("marcarNotificacionesLeidas");
export const todasLasNotificaciones: Contrato<typeof Mock.todasLasNotificaciones> =
  noConectado("todasLasNotificaciones");
