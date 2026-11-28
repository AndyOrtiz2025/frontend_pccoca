import "server-only";
import type { Rol } from "@/lib/auth/roles";
import { ReglaNegocioError, SinPermisoError } from "@/lib/api";
import { almacen } from "@/lib/mocks/store";
import { normalizar } from "@/lib/reglas/busqueda";
import type { ComentarioInput, NotaPersonalInput } from "@/schemas/comentario.schema";
import type { Comentario, EstadoComentario, NotaPersonal } from "@/types/comentario";

// ─── Comentarios (sección 8.6) ───────────────────────────────

/** Solo Paola y Oscar tienen bandeja; cada uno ve únicamente los suyos. */
function exigirAdmin(rol: Rol): "paola" | "oscar" {
  if (rol !== "paola" && rol !== "oscar") throw new SinPermisoError();
  return rol;
}

export function estadoComentario(c: Comentario): EstadoComentario {
  if (c.entendido) return "entendido";
  if (c.visto) return "visto";
  return "enviado";
}

const masNuevo = (a: { fecha: string }, b: { fecha: string }) => b.fecha.localeCompare(a.fecha);

/** El Empleado manda un comentario a Paola u Oscar. */
export async function enviarComentario(
  rol: Rol,
  usuario: string,
  nombre: string,
  datos: ComentarioInput,
  ahora = new Date(),
): Promise<Comentario> {
  if (rol !== "empleado") throw new SinPermisoError();
  const comentario: Comentario = {
    id: `CM-${crypto.randomUUID()}`,
    para: datos.para,
    deUsuario: usuario,
    de: nombre,
    mensaje: datos.mensaje,
    fecha: ahora.toISOString(),
  };
  almacen().comentarios.push(comentario);
  return comentario;
}

export interface ComentarioEnviado {
  id: string;
  para: "paola" | "oscar";
  mensaje: string;
  fecha: string;
  estado: EstadoComentario;
}

/** "Enviados" del Empleado: solo los suyos, con su estado (Enviado, Visto, Entendido). */
export async function obtenerEnviados(rol: Rol, usuario: string): Promise<ComentarioEnviado[]> {
  if (rol !== "empleado") throw new SinPermisoError();
  return almacen()
    .comentarios.filter((c) => c.deUsuario === usuario)
    .sort(masNuevo)
    .slice(0, 30)
    .map((c) => ({
      id: c.id,
      para: c.para,
      mensaje: c.mensaje,
      fecha: c.fecha,
      estado: estadoComentario(c),
    }));
}

/** Bandeja de Paola u Oscar, el más nuevo primero. */
export async function obtenerBandejaComentarios(rol: Rol): Promise<Comentario[]> {
  const para = exigirAdmin(rol);
  return structuredClone(
    almacen()
      .comentarios.filter((c) => c.para === para)
      .sort(masNuevo),
  );
}

/** Al abrir la bandeja, lo nuevo queda "Visto" (el empleado lo ve en sus Enviados). */
export async function marcarComentariosVistos(rol: Rol, ahora = new Date()): Promise<number> {
  const para = exigirAdmin(rol);
  let marcados = 0;
  for (const c of almacen().comentarios) {
    if (c.para === para && !c.visto) {
      c.visto = ahora.toISOString();
      marcados++;
    }
  }
  return marcados;
}

/** "Entendido": pasa a la pestaña de entendidos. No se borra nunca. */
export async function marcarEntendido(rol: Rol, id: string, ahora = new Date()) {
  const para = exigirAdmin(rol);
  const c = almacen().comentarios.find((x) => x.id === id && x.para === para);
  // Si es de la otra persona, se responde igual que si no existiera.
  if (!c) throw new ReglaNegocioError("Ese comentario no existe");
  c.visto ??= ahora.toISOString();
  c.entendido ??= ahora.toISOString();
}

// ─── Block de notas (Paola y Oscar, cada quien las suyas) ─────

function buscarNota(dueno: "paola" | "oscar", id: string): NotaPersonal {
  const n = almacen().notas.find((x) => x.id === id && x.dueno === dueno);
  if (!n) throw new ReglaNegocioError("Esa nota ya no existe");
  return n;
}

/** Notas de quien entra, la editada más reciente primero; con buscador (título y contenido). */
export async function obtenerNotas(rol: Rol, consulta = ""): Promise<NotaPersonal[]> {
  const dueno = exigirAdmin(rol);
  const q = normalizar(consulta);
  return structuredClone(
    almacen()
      .notas.filter((n) => n.dueno === dueno)
      .filter((n) => !q || normalizar(`${n.titulo} ${n.contenido}`).includes(q))
      .sort((a, b) => b.editada.localeCompare(a.editada)),
  );
}

export async function crearNota(
  rol: Rol,
  datos: NotaPersonalInput,
  ahora = new Date(),
): Promise<NotaPersonal> {
  const dueno = exigirAdmin(rol);
  const a = almacen();
  if (a.notas.filter((n) => n.dueno === dueno).length >= 300)
    throw new ReglaNegocioError("Llegaste a 300 notas: borra las que ya no uses");
  const nota: NotaPersonal = {
    id: `NP-${crypto.randomUUID()}`,
    dueno,
    ...datos,
    creada: ahora.toISOString(),
    editada: ahora.toISOString(),
  };
  a.notas.push(nota);
  return nota;
}

export async function editarNota(
  rol: Rol,
  id: string,
  datos: NotaPersonalInput,
  ahora = new Date(),
) {
  const n = buscarNota(exigirAdmin(rol), id);
  n.titulo = datos.titulo;
  n.contenido = datos.contenido;
  n.editada = ahora.toISOString();
}

/** Las notas sí se borran (para no acumular basura). */
export async function borrarNota(rol: Rol, id: string) {
  const dueno = exigirAdmin(rol);
  buscarNota(dueno, id);
  const a = almacen();
  a.notas = a.notas.filter((n) => n.id !== id);
}
