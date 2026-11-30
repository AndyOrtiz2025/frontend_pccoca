import "server-only";
import { autenticar } from "@/lib/datos/mock/api-usuarios";
import type { Rol } from "./roles";
import type { Sesion } from "./session";

/**
 * Login mientras no existe el backend (USE_MOCKS=true): valida contra los usuarios del almacén,
 * con la contraseña cifrada. Cuando el backend esté listo, /api/auth/login llamará a BACKEND_URL.
 */
export function autenticarMock(perfil: Rol, usuario: string, password: string): Sesion | null {
  return autenticar(perfil, usuario, password);
}
