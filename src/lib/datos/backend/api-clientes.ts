import "server-only";
import type { Contrato } from "@/lib/datos/fuente";
import type * as Mock from "@/lib/datos/mock/api-clientes";
import { noConectado } from "./no-conectado";

/**
 * Clientes frecuentes de Paola: datos, contraseñas, archivos y notas, contra el backend.
 *
 * TODO(backend): cada función se reemplaza por su llamada real con `llamarBackend` (./cliente.ts)
 * cuando el backend tenga ese módulo. Mientras, responden 503 "todavía no está conectada".
 */
export const agregarContrasena: Contrato<typeof Mock.agregarContrasena> =
  noConectado("agregarContrasena");
export const agregarDato: Contrato<typeof Mock.agregarDato> = noConectado("agregarDato");
export const agregarNotaCliente: Contrato<typeof Mock.agregarNotaCliente> =
  noConectado("agregarNotaCliente");
export const cambiarActivoCliente: Contrato<typeof Mock.cambiarActivoCliente> =
  noConectado("cambiarActivoCliente");
export const crearCliente: Contrato<typeof Mock.crearCliente> = noConectado("crearCliente");
export const editarContrasena: Contrato<typeof Mock.editarContrasena> =
  noConectado("editarContrasena");
export const editarDato: Contrato<typeof Mock.editarDato> = noConectado("editarDato");
export const obtenerClientes: Contrato<typeof Mock.obtenerClientes> =
  noConectado("obtenerClientes");
export const obtenerFichaCliente: Contrato<typeof Mock.obtenerFichaCliente> =
  noConectado("obtenerFichaCliente");
export const quitarArchivoCliente: Contrato<typeof Mock.quitarArchivoCliente> =
  noConectado("quitarArchivoCliente");
export const quitarContrasena: Contrato<typeof Mock.quitarContrasena> =
  noConectado("quitarContrasena");
export const quitarDato: Contrato<typeof Mock.quitarDato> = noConectado("quitarDato");
export const quitarNotaCliente: Contrato<typeof Mock.quitarNotaCliente> =
  noConectado("quitarNotaCliente");
export const renombrarCliente: Contrato<typeof Mock.renombrarCliente> =
  noConectado("renombrarCliente");
export const subirArchivosCliente: Contrato<typeof Mock.subirArchivosCliente> =
  noConectado("subirArchivosCliente");
export const verContrasena: Contrato<typeof Mock.verContrasena> = noConectado("verContrasena");
