import "server-only";
import type { Contrato } from "@/lib/datos/fuente";
import type * as Mock from "@/lib/datos/mock/api-caja";
import type { DiaCaja, MesCaja } from "@/types/caja";
import type { EnProceso } from "@/types/proceso";
import { llamarBackend } from "./cliente";

/** Cuadre de caja contra el backend (solo Paola; quién cuadra lo pone el backend con la sesión). */
const dia = (d: string) => `/caja/dias/${encodeURIComponent(d)}`;

export const obtenerDiaCaja: Contrato<typeof Mock.obtenerDiaCaja> = (_rol, d) =>
  llamarBackend<DiaCaja>(dia(d));

export const obtenerMesCaja: Contrato<typeof Mock.obtenerMesCaja> = (_rol, mes) =>
  llamarBackend<MesCaja>(`/caja/meses/${encodeURIComponent(mes)}`);

export const cuadrarCaja: Contrato<typeof Mock.cuadrarCaja> = (_rol, _nombre, d, cuadre) =>
  llamarBackend<DiaCaja>(`${dia(d)}/cuadre`, { metodo: "POST", cuerpo: cuadre });

/** Trámites que Paola hace por su cuenta (sin pasar por el mostrador). */
export const crearTramitePaola: Contrato<typeof Mock.crearTramitePaola> = (_rol, _nombre, datos) =>
  llamarBackend<EnProceso>("/tramites-de-paola", { metodo: "POST", cuerpo: datos });

export const quitarTramitePaola: Contrato<typeof Mock.quitarTramitePaola> = async (
  _rol,
  _nombre,
  id,
) => {
  await llamarBackend<void>(`/tramites-de-paola/${encodeURIComponent(id)}`, { metodo: "DELETE" });
};
