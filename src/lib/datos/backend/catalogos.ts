import "server-only";
import type { Contrato } from "@/lib/datos/fuente";
import type * as Mock from "@/lib/datos/mock/api";
import type { ServicioTecnico } from "@/types/servicio";
import type { ModuloTramite, Tramite, TramiteAdmin } from "@/types/tramite";
import { llamarBackend } from "./cliente";

/**
 * Catálogo de trámites (lo administra Paola) y servicios activos, contra el backend. Quién
 * cambió un precio lo pone el backend con la sesión.
 */
const tramite = (id: string) => `/tramites/${encodeURIComponent(id)}`;
const modulo = (id: string) => `/tramites/modulos/${encodeURIComponent(id)}`;

export const obtenerModulosTramite: Contrato<typeof Mock.obtenerModulosTramite> = () =>
  llamarBackend<ModuloTramite[]>("/tramites/modulos");

export const obtenerTramites: Contrato<typeof Mock.obtenerTramites> = () =>
  llamarBackend<Tramite[]>("/tramites");

export const obtenerTramitesAdmin: Contrato<typeof Mock.obtenerTramitesAdmin> = () =>
  llamarBackend<TramiteAdmin[]>("/tramites/admin");

export const crearTramite: Contrato<typeof Mock.crearTramite> = (_rol, datos) =>
  llamarBackend<Tramite>("/tramites", { metodo: "POST", cuerpo: datos });

export const editarTramite: Contrato<typeof Mock.editarTramite> = (_rol, id, datos) =>
  llamarBackend<Tramite>(tramite(id), { metodo: "PATCH", cuerpo: datos });

export const cambiarActivoTramite: Contrato<typeof Mock.cambiarActivoTramite> = async (
  _rol,
  id,
  activo,
) => {
  await llamarBackend<void>(`${tramite(id)}/activo`, { metodo: "POST", cuerpo: { activo } });
};

export const crearModuloTramite: Contrato<typeof Mock.crearModuloTramite> = (_rol, nombre) =>
  llamarBackend<ModuloTramite>("/tramites/modulos", { metodo: "POST", cuerpo: { nombre } });

export const renombrarModuloTramite: Contrato<typeof Mock.renombrarModuloTramite> = async (
  _rol,
  id,
  nombre,
) => {
  await llamarBackend<ModuloTramite>(modulo(id), { metodo: "PATCH", cuerpo: { nombre } });
};

export const moverModuloTramite: Contrato<typeof Mock.moverModuloTramite> = async (
  _rol,
  id,
  hacia,
) => {
  await llamarBackend<ModuloTramite>(modulo(id), { metodo: "PATCH", cuerpo: { mover: hacia } });
};

export const eliminarModuloTramite: Contrato<typeof Mock.eliminarModuloTramite> = async (
  _rol,
  id,
) => {
  await llamarBackend<void>(modulo(id), { metodo: "DELETE" });
};

/** Lo que ve el empleado (y Oscar); Paola no tiene acceso (lo rechaza el backend). */
export const obtenerServicios: Contrato<typeof Mock.obtenerServicios> = () =>
  llamarBackend<ServicioTecnico[]>("/servicios");
