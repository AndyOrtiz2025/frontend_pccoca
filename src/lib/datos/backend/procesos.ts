import "server-only";
import type { Contrato } from "@/lib/datos/fuente";
import type * as Mock from "@/lib/datos/mock/api";
import type { ArchivoAdjunto, Entrada, EntradaServicio, EntradaTramite } from "@/types/entrada";
import type { ArchivoEntrega, EnProceso, Historial, TarjetaSat } from "@/types/proceso";
import { llamarBackend, llamarBackendArchivo } from "./cliente";

/**
 * Entradas y procesos (trámites de Paola y servicios de Oscar) contra el backend. Quién manda,
 * escribe o entrega lo pone el backend con la sesión; el nombre y el precio salen de su catálogo.
 */
const proceso = (id: string) => `/procesos/${encodeURIComponent(id)}`;
const entrada = (id: string) => `/entradas/${encodeURIComponent(id)}`;

/** multipart: "datos" (JSON) + "archivos". */
function formulario(datos: unknown, archivos: { nombre: string; datos: Uint8Array }[]): FormData {
  const form = new FormData();
  if (datos !== undefined) {
    form.append("datos", new Blob([JSON.stringify(datos)], { type: "application/json" }));
  }
  for (const a of archivos) form.append("archivos", new Blob([a.datos as BlobPart]), a.nombre);
  return form;
}

// ─── Entradas ───

export const crearEntradaTramite: Contrato<typeof Mock.crearEntradaTramite> = (
  datos,
  _enviadaPor,
  archivos = [],
) =>
  llamarBackend<EntradaTramite>("/entradas/tramite", {
    metodo: "POST",
    cuerpo: formulario(datos, archivos),
  });

export const crearEntradaServicio: Contrato<typeof Mock.crearEntradaServicio> = (datos) =>
  llamarBackend<EntradaServicio>("/entradas/servicio", { metodo: "POST", cuerpo: datos });

export const obtenerEntradas: Contrato<typeof Mock.obtenerEntradas> = () =>
  llamarBackend<Entrada[]>("/entradas");

export const marcarEntradaLeida: Contrato<typeof Mock.marcarEntradaLeida> = async (_rol, id) => {
  await llamarBackend<void>(`${entrada(id)}/leida`, { metodo: "POST" });
};

export const descartarEntrada: Contrato<typeof Mock.descartarEntrada> = async (_rol, id) => {
  await llamarBackend<void>(`${entrada(id)}/descartar`, { metodo: "POST" });
};

export const convertirEntrada: Contrato<typeof Mock.convertirEntrada> = (_rol, id) =>
  llamarBackend<EnProceso>(`${entrada(id)}/convertir`, { metodo: "POST" });

// ─── Procesos ───

export const obtenerProcesos: Contrato<typeof Mock.obtenerProcesos> = () =>
  llamarBackend<EnProceso[]>("/procesos");

export const cambiarEstadoProceso: Contrato<typeof Mock.cambiarEstadoProceso> = (
  _rol,
  id,
  estado,
) => llamarBackend<EnProceso>(`${proceso(id)}/estado`, { metodo: "POST", cuerpo: { estado } });

export const definirCobro: Contrato<typeof Mock.definirCobro> = (_rol, id, total, detalle) =>
  llamarBackend<EnProceso>(`${proceso(id)}/cobro`, {
    metodo: "POST",
    cuerpo: { total, ...(detalle && { detalle }) },
  });

export const agregarNotaProceso: Contrato<typeof Mock.agregarNotaProceso> = (
  _rol,
  id,
  _autor,
  texto,
) => llamarBackend<EnProceso>(`${proceso(id)}/notas`, { metodo: "POST", cuerpo: { texto } });

export const editarNotaProceso: Contrato<typeof Mock.editarNotaProceso> = (
  _rol,
  id,
  notaId,
  texto,
) =>
  llamarBackend<EnProceso>(`${proceso(id)}/notas/${encodeURIComponent(notaId)}`, {
    metodo: "PATCH",
    cuerpo: { texto },
  });

export const marcarEntregado: Contrato<typeof Mock.marcarEntregado> = async (
  procesoId,
  _usuario,
  _ahora,
  pago,
) => {
  await llamarBackend<void>(`${proceso(procesoId)}/entregar`, {
    metodo: "POST",
    ...(pago && { cuerpo: pago }),
  });
};

export const subirArchivosProceso: Contrato<typeof Mock.subirArchivosProceso> = (
  _rol,
  id,
  entrantes,
) =>
  llamarBackend<ArchivoEntrega[]>(`${proceso(id)}/archivos`, {
    metodo: "POST",
    cuerpo: formulario(undefined, entrantes),
  });

export const quitarArchivoProceso: Contrato<typeof Mock.quitarArchivoProceso> = async (
  _rol,
  id,
  archivoId,
) => {
  await llamarBackend<void>(`${proceso(id)}/archivos/${encodeURIComponent(archivoId)}`, {
    metodo: "DELETE",
  });
};

export const guardarTarjetaSat: Contrato<typeof Mock.guardarTarjetaSat> = (_rol, id, datos) =>
  llamarBackend<TarjetaSat>(`${proceso(id)}/tarjeta`, { metodo: "POST", cuerpo: datos });

export const borrarTarjetaSat: Contrato<typeof Mock.borrarTarjetaSat> = async (_rol, id) => {
  await llamarBackend<void>(`${proceso(id)}/tarjeta`, { metodo: "DELETE" });
};

// ─── Archivos e historial ───

/** Quién puede bajar cada archivo lo revisa el backend (documentos de clientes: solo Paola). */
export const obtenerArchivo: Contrato<typeof Mock.obtenerArchivo> = async (_rol, id) => {
  const { tipo, datos, nombre } = await llamarBackendArchivo(`/archivos/${encodeURIComponent(id)}`);
  const meta: ArchivoAdjunto = {
    id,
    nombre: nombre ?? "archivo",
    tipo: tipo as ArchivoAdjunto["tipo"],
    tamano: datos.byteLength,
  };
  return { meta, datos };
};

export const obtenerHistorial: Contrato<typeof Mock.obtenerHistorial> = () =>
  llamarBackend<Historial>("/historial");

export const vaciarHistorial: Contrato<typeof Mock.vaciarHistorial> = () =>
  llamarBackend<{ quitados: number }>("/historial/vaciar", { metodo: "POST" });
