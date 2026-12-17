import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { Rol } from "@/lib/auth/roles";
import { cifrarContrasena, verificarContrasena } from "@/lib/auth/contrasenas";
import type { Sesion } from "@/lib/auth/session";
import { almacen } from "@/lib/mocks/store";
import { borrarFoto, guardarFoto } from "./api";
import { normalizar } from "@/lib/reglas/busqueda";
import type {
  CrearEmpleadoInput,
  EditarEmpleadoInput,
  PerfilInput,
} from "@/schemas/usuario.schema";
import type { UsuarioRegistrado, UsuarioVista } from "@/types/usuario";
import { ReglaNegocioError, SinPermisoError } from "@/lib/errores";

// ─── Entrar y sesiones ───────────────────────────────────────

/** Valida usuario y contraseña para el perfil elegido. null si algo no coincide o está desactivado. */
export function autenticar(
  perfil: Rol,
  usuario: string,
  contrasena: string,
  ahora = new Date(),
): Sesion | null {
  const u = almacen().usuarios.find((x) => x.usuario === usuario.trim().toLowerCase());
  // Se verifica la contraseña aunque el perfil no coincida, para tardar lo mismo.
  const ok = u ? verificarContrasena(contrasena, u.contrasenaCifrada) : false;
  if (!u || !ok || u.rol !== perfil || !u.activo) return null;
  u.ultimoIngreso = ahora.toISOString();
  return { usuario: u.usuario, nombre: u.nombre, rol: u.rol, version: u.version };
}

/**
 * ¿La sesión sigue valiendo? Deja de valer si eliminaron o desactivaron al usuario, o si le
 * cambiaron la contraseña después de entrar. Devuelve la sesión con el nombre al día.
 */
export function sesionVigente(sesion: Sesion): Sesion | null {
  const u = almacen().usuarios.find((x) => x.usuario === sesion.usuario);
  if (!u || !u.activo || u.rol !== sesion.rol || u.version !== (sesion.version ?? 1)) return null;
  return { ...sesion, nombre: u.nombre, fotoUrl: u.fotoUrl };
}

function aVista(u: UsuarioRegistrado): UsuarioVista {
  return {
    usuario: u.usuario,
    nombre: u.nombre,
    rol: u.rol,
    correo: u.correo,
    telefono: u.telefono,
    activo: u.activo,
    creado: u.creado,
    ultimoIngreso: u.ultimoIngreso,
    fotoUrl: u.fotoUrl,
  };
}

// ─── Usuarios (solo Oscar, solo empleados) ─────────────────────

function exigirOscar(rol: Rol) {
  if (rol !== "oscar") throw new SinPermisoError();
}

function empleado(usuario: string): UsuarioRegistrado {
  const u = almacen().usuarios.find((x) => x.usuario === usuario && x.rol === "empleado");
  if (!u) throw new ReglaNegocioError("Ese empleado no existe");
  return u;
}

export async function obtenerEmpleados(rol: Rol): Promise<UsuarioVista[]> {
  exigirOscar(rol);
  return almacen()
    .usuarios.filter((u) => u.rol === "empleado")
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))
    .map(aVista);
}

const ocupado = (usuario: string) =>
  almacen().usuarios.some((u) => u.usuario === usuario) ||
  almacen().usuariosEliminados.includes(usuario);

/** "Luis Pérez" → "luis"; si ya existe, "luis.p", "luis.pe"… y al final "luis2", "luis3"… */
export function sugerirUsuario(nombre: string): string {
  const partes = normalizar(nombre)
    .replace(/[^a-z ]/g, "")
    .split(" ")
    .filter(Boolean);
  const base = (partes[0] ?? "empleado").slice(0, 16);
  if (base.length >= 3 && !ocupado(base)) return base;
  const apellido = partes[1] ?? "";
  for (let i = 1; i <= apellido.length; i++) {
    const op = `${base}.${apellido.slice(0, i)}`;
    if (op.length <= 20 && op.length >= 3 && !ocupado(op)) return op;
  }
  for (let n = 2; ; n++) if (!ocupado(`${base}${n}`)) return `${base}${n}`;
}

export async function crearEmpleado(
  rol: Rol,
  datos: CrearEmpleadoInput,
  ahora = new Date(),
): Promise<UsuarioVista> {
  exigirOscar(rol);
  if (almacen().usuariosEliminados.includes(datos.usuario)) {
    throw new ReglaNegocioError(
      `El usuario ${datos.usuario} fue de un empleado eliminado: elige otro`,
    );
  }
  if (ocupado(datos.usuario)) throw new ReglaNegocioError(`El usuario ${datos.usuario} ya existe`);
  const u: UsuarioRegistrado = {
    usuario: datos.usuario,
    nombre: datos.nombre,
    rol: "empleado",
    telefono: datos.telefono,
    contrasenaCifrada: cifrarContrasena(datos.nueva),
    activo: true,
    version: 1,
    creado: ahora.toISOString(),
  };
  almacen().usuarios.push(u);
  return aVista(u);
}

export async function editarEmpleado(rol: Rol, usuario: string, datos: EditarEmpleadoInput) {
  exigirOscar(rol);
  const u = empleado(usuario);
  u.nombre = datos.nombre;
  u.telefono = datos.telefono;
}

/** Contraseña nueva sin pedir la actual; las sesiones abiertas del empleado se cierran. */
export async function asignarContrasena(rol: Rol, usuario: string, nueva: string) {
  exigirOscar(rol);
  const u = empleado(usuario);
  u.contrasenaCifrada = cifrarContrasena(nueva);
  u.version++;
}

/** Desactivado no entra (y si estaba dentro, lo saca). Se puede reactivar. */
export async function cambiarActivoEmpleado(rol: Rol, usuario: string, activo: boolean) {
  exigirOscar(rol);
  const u = empleado(usuario);
  if (u.activo === activo) return;
  u.activo = activo;
  u.version++;
}

/**
 * Elimina la cuenta. Sus ventas y fiados conservan "Atendió: Luis" porque ese nombre se
 * guarda en cada registro; el usuario queda reservado para no mezclar historiales.
 */
export async function eliminarEmpleado(rol: Rol, usuario: string) {
  exigirOscar(rol);
  empleado(usuario);
  const a = almacen();
  a.usuarios = a.usuarios.filter((u) => u.usuario !== usuario);
  a.usuariosEliminados.push(usuario);
}

// ─── Mi perfil (Paola y Oscar) ─────────────────────────────────

function yo(sesion: Sesion): UsuarioRegistrado {
  if (sesion.rol !== "paola" && sesion.rol !== "oscar") throw new SinPermisoError();
  const u = almacen().usuarios.find((x) => x.usuario === sesion.usuario);
  if (!u) throw new SinPermisoError();
  return u;
}

export async function obtenerPerfil(sesion: Sesion): Promise<UsuarioVista> {
  return aVista(yo(sesion));
}

/** Pone o cambia mi foto (JPG, PNG o WebP de hasta 2 MB). La anterior se borra. */
export async function cambiarMiFoto(sesion: Sesion, foto: Uint8Array): Promise<UsuarioVista> {
  const u = yo(sesion);
  const anterior = u.fotoUrl;
  u.fotoUrl = guardarFoto(foto);
  borrarFoto(anterior);
  return aVista(u);
}

export async function quitarMiFoto(sesion: Sesion): Promise<UsuarioVista> {
  const u = yo(sesion);
  borrarFoto(u.fotoUrl);
  u.fotoUrl = undefined;
  return aVista(u);
}

export async function editarPerfil(sesion: Sesion, datos: PerfilInput) {
  const u = yo(sesion);
  const repetido = almacen().usuarios.find((x) => x.correo === datos.correo && x !== u);
  if (repetido) throw new ReglaNegocioError("Ese correo ya lo usa otra cuenta");
  u.nombre = datos.nombre;
  u.correo = datos.correo;
  u.telefono = datos.telefono;
}

/**
 * Cambiar mi contraseña (pide la actual). Devuelve la sesión nueva para seguir dentro;
 * las demás sesiones abiertas (otro teléfono, otra compu) se cierran.
 */
export async function cambiarMiContrasena(
  sesion: Sesion,
  actual: string,
  nueva: string,
): Promise<Sesion> {
  const u = yo(sesion);
  if (!verificarContrasena(actual, u.contrasenaCifrada)) {
    throw new ReglaNegocioError("La contraseña actual no es correcta");
  }
  if (actual === nueva) throw new ReglaNegocioError("La nueva debe ser distinta a la actual");
  u.contrasenaCifrada = cifrarContrasena(nueva);
  u.version++;
  return { usuario: u.usuario, nombre: u.nombre, rol: u.rol, version: u.version };
}

// ─── Olvidé mi contraseña (Paola y Oscar) ──────────────────────

/** El enlace vence en 30 minutos y sirve una sola vez. */
export const VENCE_ENLACE_MIN = 30;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/**
 * Si el correo es de Paola u Oscar, crea un enlace de un solo uso y devuelve el token para
 * mandarlo por correo. Si no, devuelve null; la ruta responde igual en los dos casos.
 */
export function solicitarRestablecer(correo: string, ahora = new Date()): string | null {
  const a = almacen();
  const u = a.usuarios.find(
    (x) => x.correo === correo.trim().toLowerCase() && x.activo && x.rol !== "empleado",
  );
  if (!u) return null;
  // Pedir otro enlace anula los anteriores.
  for (const t of a.tokensRestablecer) if (t.usuario === u.usuario) t.usado = true;
  const token = randomBytes(32).toString("base64url");
  a.tokensRestablecer.push({
    hash: hashToken(token),
    usuario: u.usuario,
    vence: new Date(ahora.getTime() + VENCE_ENLACE_MIN * 60_000).toISOString(),
    usado: false,
  });
  return token;
}

/** Guarda la nueva contraseña con el token del correo; el token queda inservible. */
export function restablecerConToken(token: string, nueva: string, ahora = new Date()) {
  const a = almacen();
  const t = a.tokensRestablecer.find((x) => x.hash === hashToken(token));
  if (!t || t.usado || t.vence < ahora.toISOString()) {
    throw new ReglaNegocioError("El enlace ya no es válido. Pide uno nuevo.");
  }
  const u = a.usuarios.find((x) => x.usuario === t.usuario && x.activo);
  if (!u) throw new ReglaNegocioError("El enlace ya no es válido. Pide uno nuevo.");
  t.usado = true;
  u.contrasenaCifrada = cifrarContrasena(nueva);
  u.version++;
}
