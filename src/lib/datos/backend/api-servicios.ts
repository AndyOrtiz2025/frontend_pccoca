import "server-only";
import type { Contrato } from "@/lib/datos/fuente";
import type * as Mock from "@/lib/datos/mock/api-servicios";
import { noConectado } from "./no-conectado";

/**
 * Catálogo de servicios técnicos de Oscar, contra el backend.
 *
 * TODO(backend): cada función se reemplaza por su llamada real con `llamarBackend` (./cliente.ts)
 * cuando el backend tenga ese módulo. Mientras, responden 503 "todavía no está conectada".
 */
export const cambiarActivoServicio: Contrato<typeof Mock.cambiarActivoServicio> =
  noConectado("cambiarActivoServicio");
export const crearServicio: Contrato<typeof Mock.crearServicio> = noConectado("crearServicio");
export const editarServicio: Contrato<typeof Mock.editarServicio> = noConectado("editarServicio");
export const obtenerServiciosAdmin: Contrato<typeof Mock.obtenerServiciosAdmin> =
  noConectado("obtenerServiciosAdmin");
