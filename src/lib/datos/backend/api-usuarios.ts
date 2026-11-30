import "server-only";
import type { Contrato } from "@/lib/datos/fuente";
import type * as Mock from "@/lib/datos/mock/api-usuarios";
import { noConectado } from "./no-conectado";

/**
 * Usuarios, mi perfil y recuperar contraseña, contra el backend.
 *
 * TODO(backend): cada función se reemplaza por su llamada real con `llamarBackend` (./cliente.ts)
 * cuando el backend tenga ese módulo. Mientras, responden 503 "todavía no está conectada".
 */
export const asignarContrasena: Contrato<typeof Mock.asignarContrasena> =
  noConectado("asignarContrasena");
export const cambiarActivoEmpleado: Contrato<typeof Mock.cambiarActivoEmpleado> =
  noConectado("cambiarActivoEmpleado");
export const cambiarMiContrasena: Contrato<typeof Mock.cambiarMiContrasena> =
  noConectado("cambiarMiContrasena");
export const crearEmpleado: Contrato<typeof Mock.crearEmpleado> = noConectado("crearEmpleado");
export const editarEmpleado: Contrato<typeof Mock.editarEmpleado> = noConectado("editarEmpleado");
export const editarPerfil: Contrato<typeof Mock.editarPerfil> = noConectado("editarPerfil");
export const eliminarEmpleado: Contrato<typeof Mock.eliminarEmpleado> =
  noConectado("eliminarEmpleado");
export const obtenerEmpleados: Contrato<typeof Mock.obtenerEmpleados> =
  noConectado("obtenerEmpleados");
export const obtenerPerfil: Contrato<typeof Mock.obtenerPerfil> = noConectado("obtenerPerfil");
export const restablecerConToken: Contrato<typeof Mock.restablecerConToken> =
  noConectado("restablecerConToken");
export const sesionVigente: Contrato<typeof Mock.sesionVigente> = noConectado("sesionVigente");
export const solicitarRestablecer: Contrato<typeof Mock.solicitarRestablecer> =
  noConectado("solicitarRestablecer");
export const sugerirUsuario: Contrato<typeof Mock.sugerirUsuario> = noConectado("sugerirUsuario");
