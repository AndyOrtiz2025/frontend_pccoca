import "server-only";
import type { Contrato } from "@/lib/datos/fuente";
import type * as Mock from "@/lib/datos/mock/api-reportes";
import { noConectado } from "./no-conectado";

/**
 * Reportes mensuales y gastos, contra el backend.
 *
 * TODO(backend): cada función se reemplaza por su llamada real con `llamarBackend` (./cliente.ts)
 * cuando el backend tenga ese módulo. Mientras, responden 503 "todavía no está conectada".
 */
export const agregarGasto: Contrato<typeof Mock.agregarGasto> = noConectado("agregarGasto");
export const editarGasto: Contrato<typeof Mock.editarGasto> = noConectado("editarGasto");
export const obtenerReporte: Contrato<typeof Mock.obtenerReporte> = noConectado("obtenerReporte");
export const quitarGasto: Contrato<typeof Mock.quitarGasto> = noConectado("quitarGasto");
