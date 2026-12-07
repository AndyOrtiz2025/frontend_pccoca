import "server-only";
import type { Contrato } from "@/lib/datos/fuente";
import type * as Mock from "@/lib/datos/mock/api-caja";
import type { DiaCaja, MesCaja } from "@/types/caja";
import { llamarBackend } from "./cliente";

/** Cuadre de caja contra el backend (solo Paola; quién cuadra lo pone el backend con la sesión). */
const dia = (d: string) => `/caja/dias/${encodeURIComponent(d)}`;

export const obtenerDiaCaja: Contrato<typeof Mock.obtenerDiaCaja> = (_rol, d) =>
  llamarBackend<DiaCaja>(dia(d));

export const obtenerMesCaja: Contrato<typeof Mock.obtenerMesCaja> = (_rol, mes) =>
  llamarBackend<MesCaja>(`/caja/meses/${encodeURIComponent(mes)}`);

export const agregarExterno: Contrato<typeof Mock.agregarExterno> = (_rol, _nombre, d, datos) =>
  llamarBackend<DiaCaja>(`${dia(d)}/externos`, { metodo: "POST", cuerpo: datos });

export const quitarExterno: Contrato<typeof Mock.quitarExterno> = (_rol, d, id) =>
  llamarBackend<DiaCaja>(`${dia(d)}/externos/${encodeURIComponent(id)}`, { metodo: "DELETE" });

export const cuadrarCaja: Contrato<typeof Mock.cuadrarCaja> = (_rol, _nombre, d, cuadre) =>
  llamarBackend<DiaCaja>(`${dia(d)}/cuadre`, { metodo: "POST", cuerpo: cuadre });
