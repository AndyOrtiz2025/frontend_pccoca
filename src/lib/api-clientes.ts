import "server-only";
import * as backend from "@/lib/datos/backend/api-clientes";
import { conectar } from "@/lib/datos/fuente";
import * as mock from "@/lib/datos/mock/api-clientes";

/**
 * Clientes frecuentes de Paola: datos, contraseñas, archivos y notas.
 *
 * Es lo ÚNICO que usan las pantallas y las rutas /api. Según `USE_MOCKS`, cada función va a los
 * datos de prueba (`datos/mock/api-clientes.ts`) o al backend (`datos/backend/api-clientes.ts`): ver `datos/fuente.ts`.
 */
const funcion = conectar(mock, backend);

export const agregarContrasena = funcion("agregarContrasena");
export const agregarDato = funcion("agregarDato");
export const agregarNotaCliente = funcion("agregarNotaCliente");
export const cambiarActivoCliente = funcion("cambiarActivoCliente");
export const crearCliente = funcion("crearCliente");
export const editarContrasena = funcion("editarContrasena");
export const editarDato = funcion("editarDato");
export const editarNotaCliente = funcion("editarNotaCliente");
export const obtenerClientes = funcion("obtenerClientes");
export const obtenerFichaCliente = funcion("obtenerFichaCliente");
export const quitarArchivoCliente = funcion("quitarArchivoCliente");
export const quitarContrasena = funcion("quitarContrasena");
export const quitarDato = funcion("quitarDato");
export const quitarNotaCliente = funcion("quitarNotaCliente");
export const renombrarCliente = funcion("renombrarCliente");
export const subirArchivosCliente = funcion("subirArchivosCliente");
export const verContrasena = funcion("verContrasena");
