import type { Rol } from "@/lib/auth/roles";

/** Cuenta para entrar al sistema. La contraseña solo se guarda cifrada. */
export interface UsuarioRegistrado {
  /** Con lo que entra: "carlos", "luis.p". No se repite ni se reutiliza al eliminar. */
  usuario: string;
  nombre: string;
  rol: Rol;
  /** Paola y Oscar: para recuperar la contraseña por correo. */
  correo?: string;
  telefono?: string;
  contrasenaCifrada: string;
  activo: boolean;
  /**
   * Sube cada vez que cambia la contraseña o se desactiva: las sesiones abiertas con un
   * número viejo dejan de valer (así se saca a quien ya no debe entrar).
   */
  version: number;
  creado: string;
  ultimoIngreso?: string;
  /** Foto de perfil (solo Paola y Oscar): `/api/imagenes/{id}`. */
  fotoUrl?: string;
}

/** Lo que ve Oscar en la lista (nunca la contraseña). */
export type UsuarioVista = Omit<UsuarioRegistrado, "contrasenaCifrada" | "version">;

/** Enlace de "Olvidé mi contraseña": se guarda solo el hash del token. */
export interface TokenRestablecer {
  hash: string;
  usuario: string;
  vence: string;
  usado: boolean;
}
