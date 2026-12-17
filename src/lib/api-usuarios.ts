import "server-only";
import * as backend from "@/lib/datos/backend/api-usuarios";
import { conectar } from "@/lib/datos/fuente";
import * as mock from "@/lib/datos/mock/api-usuarios";

/**
 * Usuarios, mi perfil y recuperar contraseña.
 *
 * Es lo ÚNICO que usan las pantallas y las rutas /api. Según `USE_MOCKS`, cada función va a los
 * datos de prueba (`datos/mock/api-usuarios.ts`) o al backend (`datos/backend/api-usuarios.ts`): ver `datos/fuente.ts`.
 */
const funcion = conectar(mock, backend);

export const asignarContrasena = funcion("asignarContrasena");
export const cambiarActivoEmpleado = funcion("cambiarActivoEmpleado");
export const cambiarMiContrasena = funcion("cambiarMiContrasena");
export const cambiarMiFoto = funcion("cambiarMiFoto");
export const crearEmpleado = funcion("crearEmpleado");
export const editarEmpleado = funcion("editarEmpleado");
export const editarPerfil = funcion("editarPerfil");
export const eliminarEmpleado = funcion("eliminarEmpleado");
export const obtenerEmpleados = funcion("obtenerEmpleados");
export const obtenerPerfil = funcion("obtenerPerfil");
export const quitarMiFoto = funcion("quitarMiFoto");
export const restablecerConToken = funcion("restablecerConToken");
export const sesionVigente = funcion("sesionVigente");
export const solicitarRestablecer = funcion("solicitarRestablecer");
export const sugerirUsuario = funcion("sugerirUsuario");
