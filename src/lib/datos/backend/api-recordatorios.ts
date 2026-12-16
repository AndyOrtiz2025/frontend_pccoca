import "server-only";
import type { Contrato } from "@/lib/datos/fuente";
import type * as Mock from "@/lib/datos/mock/api-recordatorios";
import type { ResumenCliente } from "@/types/cliente";
import type { ListaRecordatorios, RecordatorioVista } from "@/types/recordatorio";
import { llamarBackend } from "./cliente";

/**
 * Recordatorios de Paola y Oscar contra el backend (cada quien los suyos). La próxima fecha, si ya
 * toca y el nombre del cliente los calcula el backend.
 */
const recordatorio = (id: string) => `/recordatorios/${encodeURIComponent(id)}`;

export const obtenerRecordatorios: Contrato<typeof Mock.obtenerRecordatorios> = () =>
  llamarBackend<ListaRecordatorios>("/recordatorios");

export const crearRecordatorio: Contrato<typeof Mock.crearRecordatorio> = (_rol, datos) =>
  llamarBackend<RecordatorioVista>("/recordatorios", { metodo: "POST", cuerpo: datos });

export const editarRecordatorio: Contrato<typeof Mock.editarRecordatorio> = (_rol, id, datos) =>
  llamarBackend<RecordatorioVista>(recordatorio(id), { metodo: "PATCH", cuerpo: datos });

export const hechoRecordatorio: Contrato<typeof Mock.hechoRecordatorio> = (_rol, id) =>
  llamarBackend<RecordatorioVista>(`${recordatorio(id)}/hecho`, { metodo: "POST" });

export const posponerRecordatorio: Contrato<typeof Mock.posponerRecordatorio> = (_rol, id, datos) =>
  llamarBackend<RecordatorioVista>(`${recordatorio(id)}/posponer`, {
    metodo: "POST",
    cuerpo: datos,
  });

export const terminarRecordatorio: Contrato<typeof Mock.terminarRecordatorio> = async (
  _rol,
  id,
) => {
  await llamarBackend<void>(`${recordatorio(id)}/terminar`, { metodo: "POST" });
};

export const eliminarRecordatorio: Contrato<typeof Mock.eliminarRecordatorio> = async (
  _rol,
  id,
) => {
  await llamarBackend<void>(recordatorio(id), { metodo: "DELETE" });
};

export const vaciarRecordatoriosTerminados: Contrato<
  typeof Mock.vaciarRecordatoriosTerminados
> = async () =>
  (await llamarBackend<{ quitados: number }>("/recordatorios/vaciar", { metodo: "POST" })).quitados;

/** Clientes frecuentes activos para ligar: solo Paola (a Oscar no le llegan). */
export const clientesParaRecordatorio: Contrato<typeof Mock.clientesParaRecordatorio> = async (
  rol,
) => {
  if (rol !== "paola") return [];
  const clientes = await llamarBackend<ResumenCliente[]>("/clientes");
  return clientes.filter((c) => c.activo).map((c) => ({ id: c.id, nombre: c.nombre }));
};
