import "server-only";
import type { Contrato } from "@/lib/datos/fuente";
import type * as Mock from "@/lib/datos/mock/api-usuarios";
import type { UsuarioVista } from "@/types/usuario";
import { llamarBackend } from "./cliente";
import { sesionDelBackend } from "./sesion";

/**
 * Usuarios, mi perfil y recuperar contraseña, contra el backend (PR 2 del backend).
 *
 * El rol y la sesión que reciben las funciones se ignoran: el backend sabe quién es por el token.
 */
const usuario = (u: string) => `/usuarios/${encodeURIComponent(u)}`;

export const asignarContrasena: Contrato<typeof Mock.asignarContrasena> = async (
  _rol,
  u,
  nueva,
) => {
  await llamarBackend(`${usuario(u)}/contrasena`, { metodo: "POST", cuerpo: { nueva } });
};

export const cambiarActivoEmpleado: Contrato<typeof Mock.cambiarActivoEmpleado> = async (
  _rol,
  u,
  activo,
) => {
  await llamarBackend(`${usuario(u)}/activo`, { metodo: "POST", cuerpo: { activo } });
};

/** La sesión sigue siendo la misma: el backend solo cierra las otras. */
export const cambiarMiContrasena: Contrato<typeof Mock.cambiarMiContrasena> = async (
  sesion,
  actual,
  nueva,
) => {
  await llamarBackend("/perfil/contrasena", { metodo: "POST", cuerpo: { actual, nueva } });
  return sesion;
};

export const crearEmpleado: Contrato<typeof Mock.crearEmpleado> = (_rol, datos) =>
  llamarBackend<UsuarioVista>("/usuarios", { metodo: "POST", cuerpo: datos });

export const editarEmpleado: Contrato<typeof Mock.editarEmpleado> = async (_rol, u, datos) => {
  await llamarBackend(usuario(u), { metodo: "PATCH", cuerpo: datos });
};

export const cambiarMiFoto: Contrato<typeof Mock.cambiarMiFoto> = (_sesion, foto) => {
  const form = new FormData();
  form.append("foto", new Blob([foto as BlobPart]), "foto");
  return llamarBackend<UsuarioVista>("/perfil/foto", { metodo: "PUT", cuerpo: form });
};

export const quitarMiFoto: Contrato<typeof Mock.quitarMiFoto> = () =>
  llamarBackend<UsuarioVista>("/perfil/foto", { metodo: "DELETE" });

export const editarPerfil: Contrato<typeof Mock.editarPerfil> = async (_sesion, datos) => {
  await llamarBackend("/perfil", { metodo: "PATCH", cuerpo: datos });
};

export const eliminarEmpleado: Contrato<typeof Mock.eliminarEmpleado> = async (_rol, u) => {
  await llamarBackend(usuario(u), { metodo: "DELETE" });
};

export const obtenerEmpleados: Contrato<typeof Mock.obtenerEmpleados> = () =>
  llamarBackend<UsuarioVista[]>("/usuarios");

export const obtenerPerfil: Contrato<typeof Mock.obtenerPerfil> = () =>
  llamarBackend<UsuarioVista>("/perfil");

export const restablecerConToken: Contrato<typeof Mock.restablecerConToken> = async (
  token,
  nueva,
) => {
  await llamarBackend("/auth/password/reset", {
    metodo: "POST",
    cuerpo: { token, nueva },
    sinSesion: true,
  });
};

/** La sesión (con el nombre al día) según el backend; null si ya no vale. */
export const sesionVigente: Contrato<typeof Mock.sesionVigente> = () => sesionDelBackend();

/**
 * El backend manda el correo con el enlace; aquí nunca se ve el token (por eso devuelve null).
 * Responde igual exista o no el correo.
 */
export const solicitarRestablecer: Contrato<typeof Mock.solicitarRestablecer> = async (correo) => {
  await llamarBackend("/auth/password/forgot", {
    metodo: "POST",
    cuerpo: { correo },
    sinSesion: true,
  });
  return null;
};

export const sugerirUsuario: Contrato<typeof Mock.sugerirUsuario> = async (nombre) =>
  (
    await llamarBackend<{ usuario: string }>("/usuarios/sugerir", {
      consulta: { nombre },
    })
  ).usuario;
