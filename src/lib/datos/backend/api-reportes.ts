import "server-only";
import type { Contrato } from "@/lib/datos/fuente";
import type * as Mock from "@/lib/datos/mock/api-reportes";
import type { ReporteMensual } from "@/types/reporte";
import { llamarBackend } from "./cliente";

/**
 * Reporte mensual y gastos contra el backend. De quién es el reporte (Paola u Oscar) lo pone el
 * backend con la sesión.
 */
export const obtenerReporte: Contrato<typeof Mock.obtenerReporte> = (_rol, mes) =>
  llamarBackend<ReporteMensual>(`/reportes/${encodeURIComponent(mes)}`);

export const agregarGasto: Contrato<typeof Mock.agregarGasto> = async (_rol, datos) => {
  await llamarBackend<void>("/gastos", { metodo: "POST", cuerpo: datos });
};

export const editarGasto: Contrato<typeof Mock.editarGasto> = async (_rol, id, datos) => {
  await llamarBackend<void>(`/gastos/${encodeURIComponent(id)}`, {
    metodo: "PATCH",
    cuerpo: datos,
  });
};

export const quitarGasto: Contrato<typeof Mock.quitarGasto> = async (_rol, id, mes) => {
  await llamarBackend<void>(`/gastos/${encodeURIComponent(id)}`, {
    metodo: "DELETE",
    consulta: { mes },
  });
};

export const agregarAdelanto: Contrato<typeof Mock.agregarAdelanto> = async (
  _rol,
  _nombre,
  id,
  datos,
) => {
  await llamarBackend<void>(`/gastos/${encodeURIComponent(id)}/adelantos`, {
    metodo: "POST",
    cuerpo: datos,
  });
};

export const quitarAdelanto: Contrato<typeof Mock.quitarAdelanto> = async (
  _rol,
  id,
  adelantoId,
  mes,
) => {
  await llamarBackend<void>(
    `/gastos/${encodeURIComponent(id)}/adelantos/${encodeURIComponent(adelantoId)}`,
    { metodo: "DELETE", consulta: { mes } },
  );
};
