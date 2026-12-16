import "server-only";
import type { Contrato } from "@/lib/datos/fuente";
import type * as Mock from "@/lib/datos/mock/notificaciones";
import type { Notificacion } from "@/types/notificacion";
import { llamarBackend } from "./cliente";

/**
 * Notificaciones (campanita y pestaña Notificaciones) contra el backend. Las calcula el backend con
 * la sesión: cada quien ve, marca y elimina solo las suyas.
 */
export const listarNotificaciones: Contrato<typeof Mock.listarNotificaciones> = () =>
  llamarBackend<{ lista: Notificacion[]; sinLeer: number; total: number }>("/notificaciones");

export const todasLasNotificaciones: Contrato<typeof Mock.todasLasNotificaciones> = () =>
  llamarBackend<Notificacion[]>("/notificaciones/todas");

export const marcarNotificacionesLeidas: Contrato<typeof Mock.marcarNotificacionesLeidas> = async (
  _rol,
  _usuario,
  ids,
) => {
  await llamarBackend<void>("/notificaciones/leidas", {
    metodo: "POST",
    cuerpo: ids === "todas" ? { todas: true } : { ids },
  });
};

export const eliminarNotificaciones: Contrato<typeof Mock.eliminarNotificaciones> = async (
  _rol,
  _usuario,
  ids,
) =>
  (
    await llamarBackend<{ eliminadas: number }>("/notificaciones/eliminar", {
      metodo: "POST",
      cuerpo: ids === "leidas" ? { todas: true } : { ids },
    })
  ).eliminadas;
