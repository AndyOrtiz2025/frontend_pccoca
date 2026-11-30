import "server-only";
import type { Contrato } from "@/lib/datos/fuente";
import type * as Mock from "@/lib/datos/mock/api-dashboard";
import { noConectado } from "./no-conectado";

/**
 * Dashboard de Paola y Oscar, contra el backend.
 *
 * TODO(backend): cada función se reemplaza por su llamada real con `llamarBackend` (./cliente.ts)
 * cuando el backend tenga ese módulo. Mientras, responden 503 "todavía no está conectada".
 */
export const obtenerDashboard: Contrato<typeof Mock.obtenerDashboard> =
  noConectado("obtenerDashboard");
