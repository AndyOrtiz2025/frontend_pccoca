import "server-only";
import type { Contrato } from "@/lib/datos/fuente";
import type * as Mock from "@/lib/datos/mock/api-servicios";
import type { ServicioAdmin, ServicioTecnico } from "@/types/servicio";
import { llamarBackend } from "./cliente";

/**
 * Catálogo de servicios técnicos de Oscar, contra el backend. Quién cambió un precio lo pone el
 * backend con la sesión.
 */
const servicio = (id: string) => `/servicios/${encodeURIComponent(id)}`;

export const obtenerServiciosAdmin: Contrato<typeof Mock.obtenerServiciosAdmin> = () =>
  llamarBackend<ServicioAdmin[]>("/servicios/admin");

export const crearServicio: Contrato<typeof Mock.crearServicio> = (_rol, datos) =>
  llamarBackend<ServicioTecnico>("/servicios", { metodo: "POST", cuerpo: datos });

export const editarServicio: Contrato<typeof Mock.editarServicio> = (_rol, id, datos) =>
  llamarBackend<ServicioTecnico>(servicio(id), { metodo: "PATCH", cuerpo: datos });

export const cambiarActivoServicio: Contrato<typeof Mock.cambiarActivoServicio> = async (
  _rol,
  id,
  activo,
) => {
  await llamarBackend<void>(`${servicio(id)}/activo`, { metodo: "POST", cuerpo: { activo } });
};
