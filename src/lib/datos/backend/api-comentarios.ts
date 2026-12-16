import "server-only";
import type { Contrato } from "@/lib/datos/fuente";
import type * as Mock from "@/lib/datos/mock/api-comentarios";
import type { Comentario, ComentarioEnviado, NotaPersonal } from "@/types/comentario";
import { llamarBackend } from "./cliente";

/**
 * Comentarios del empleado y block de notas de Paola y Oscar, contra el backend. Quién escribe y
 * de quién es cada nota lo pone el backend con la sesión.
 */
const nota = (id: string) => `/notas/${encodeURIComponent(id)}`;

// ─── Comentarios ───

export const enviarComentario: Contrato<typeof Mock.enviarComentario> = (
  _rol,
  _usuario,
  _nombre,
  datos,
) => llamarBackend<Comentario>("/comentarios", { metodo: "POST", cuerpo: datos });

export const obtenerEnviados: Contrato<typeof Mock.obtenerEnviados> = () =>
  llamarBackend<ComentarioEnviado[]>("/comentarios/enviados");

export const obtenerBandejaComentarios: Contrato<typeof Mock.obtenerBandejaComentarios> = () =>
  llamarBackend<Comentario[]>("/comentarios");

export const marcarComentariosVistos: Contrato<typeof Mock.marcarComentariosVistos> = async () =>
  (await llamarBackend<{ marcados: number }>("/comentarios/vistos", { metodo: "POST" })).marcados;

export const marcarEntendido: Contrato<typeof Mock.marcarEntendido> = async (_rol, id) => {
  await llamarBackend<void>(`/comentarios/${encodeURIComponent(id)}/entendido`, {
    metodo: "POST",
  });
};

// ─── Block de notas ───

export const obtenerNotas: Contrato<typeof Mock.obtenerNotas> = (_rol, consulta = "") =>
  llamarBackend<NotaPersonal[]>("/notas", { consulta: { q: consulta.trim() || undefined } });

export const crearNota: Contrato<typeof Mock.crearNota> = (_rol, datos) =>
  llamarBackend<NotaPersonal>("/notas", { metodo: "POST", cuerpo: datos });

export const editarNota: Contrato<typeof Mock.editarNota> = async (_rol, id, datos) => {
  await llamarBackend<void>(nota(id), { metodo: "PATCH", cuerpo: datos });
};

export const borrarNota: Contrato<typeof Mock.borrarNota> = async (_rol, id) => {
  await llamarBackend<void>(nota(id), { metodo: "DELETE" });
};
