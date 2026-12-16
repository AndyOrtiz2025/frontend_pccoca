import "server-only";
import type { Contrato } from "@/lib/datos/fuente";
import type * as Mock from "@/lib/datos/mock/api-clientes";
import type {
  ArchivoCliente,
  ClienteFrecuente,
  FichaCliente,
  ResumenCliente,
} from "@/types/cliente";
import { ErrorBackend, llamarBackend } from "./cliente";

/**
 * Clientes frecuentes de Paola contra el backend: datos, contraseñas (cifradas allá), archivos y
 * notas. Las contraseñas solo vienen una por una con "Mostrar".
 */
const cliente = (id: string) => `/clientes/${encodeURIComponent(id)}`;
const parte = (id: string, que: string, parteId: string) =>
  `${cliente(id)}/${que}/${encodeURIComponent(parteId)}`;

export const obtenerClientes: Contrato<typeof Mock.obtenerClientes> = (_rol, consulta = "") =>
  llamarBackend<ResumenCliente[]>("/clientes", { consulta: { q: consulta.trim() || undefined } });

export const obtenerFichaCliente: Contrato<typeof Mock.obtenerFichaCliente> = async (_rol, id) => {
  try {
    return await llamarBackend<FichaCliente>(cliente(id));
  } catch (e) {
    if (e instanceof ErrorBackend && e.status === 404) return null;
    throw e;
  }
};

export const crearCliente: Contrato<typeof Mock.crearCliente> = (_rol, datos) =>
  llamarBackend<ClienteFrecuente>("/clientes", { metodo: "POST", cuerpo: datos });

export const renombrarCliente: Contrato<typeof Mock.renombrarCliente> = async (_rol, id, datos) => {
  await llamarBackend<void>(cliente(id), { metodo: "PATCH", cuerpo: datos });
};

export const cambiarActivoCliente: Contrato<typeof Mock.cambiarActivoCliente> = async (
  _rol,
  id,
  activo,
) => {
  await llamarBackend<void>(`${cliente(id)}/activo`, { metodo: "POST", cuerpo: { activo } });
};

// ── Datos ──

export const agregarDato: Contrato<typeof Mock.agregarDato> = async (_rol, id, datos) => {
  await llamarBackend<void>(`${cliente(id)}/datos`, { metodo: "POST", cuerpo: datos });
};

export const editarDato: Contrato<typeof Mock.editarDato> = async (_rol, id, datoId, datos) => {
  await llamarBackend<void>(parte(id, "datos", datoId), { metodo: "PATCH", cuerpo: datos });
};

export const quitarDato: Contrato<typeof Mock.quitarDato> = async (_rol, id, datoId) => {
  await llamarBackend<void>(parte(id, "datos", datoId), { metodo: "DELETE" });
};

// ── Contraseñas ──

export const agregarContrasena: Contrato<typeof Mock.agregarContrasena> = async (
  _rol,
  id,
  datos,
) => {
  await llamarBackend<void>(`${cliente(id)}/contrasenas`, { metodo: "POST", cuerpo: datos });
};

export const verContrasena: Contrato<typeof Mock.verContrasena> = async (_rol, id, contrasenaId) =>
  (await llamarBackend<{ contrasena: string }>(parte(id, "contrasenas", contrasenaId))).contrasena;

export const editarContrasena: Contrato<typeof Mock.editarContrasena> = async (
  _rol,
  id,
  contrasenaId,
  datos,
) => {
  await llamarBackend<void>(parte(id, "contrasenas", contrasenaId), {
    metodo: "PATCH",
    cuerpo: datos,
  });
};

export const quitarContrasena: Contrato<typeof Mock.quitarContrasena> = async (
  _rol,
  id,
  contrasenaId,
) => {
  await llamarBackend<void>(parte(id, "contrasenas", contrasenaId), { metodo: "DELETE" });
};

// ── Archivos (se descargan con obtenerArchivo, como los de las entradas) ──

export const subirArchivosCliente: Contrato<typeof Mock.subirArchivosCliente> = (
  _rol,
  id,
  entrantes,
) => {
  const form = new FormData();
  for (const a of entrantes) form.append("archivos", new Blob([a.datos as BlobPart]), a.nombre);
  return llamarBackend<ArchivoCliente[]>(`${cliente(id)}/archivos`, {
    metodo: "POST",
    cuerpo: form,
  });
};

export const quitarArchivoCliente: Contrato<typeof Mock.quitarArchivoCliente> = async (
  _rol,
  id,
  archivoId,
) => {
  await llamarBackend<void>(parte(id, "archivos", archivoId), { metodo: "DELETE" });
};

// ── Notas ──

export const agregarNotaCliente: Contrato<typeof Mock.agregarNotaCliente> = async (
  _rol,
  id,
  texto,
) => {
  await llamarBackend<void>(`${cliente(id)}/notas`, { metodo: "POST", cuerpo: { texto } });
};

export const editarNotaCliente: Contrato<typeof Mock.editarNotaCliente> = async (
  _rol,
  id,
  notaId,
  texto,
) => {
  await llamarBackend<void>(parte(id, "notas", notaId), { metodo: "PATCH", cuerpo: { texto } });
};

export const quitarNotaCliente: Contrato<typeof Mock.quitarNotaCliente> = async (
  _rol,
  id,
  notaId,
) => {
  await llamarBackend<void>(parte(id, "notas", notaId), { metodo: "DELETE" });
};
