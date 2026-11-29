import "server-only";
import type { Rol } from "@/lib/auth/roles";
import { almacen } from "@/lib/mocks/store";
import { unidadesDisponibles } from "@/lib/reglas/inventario";
import { CATEGORIAS_DE } from "@/lib/reglas/reportes";
import { insistencia, textoInsistir, toca } from "@/lib/reglas/recordatorios";
import type { Producto } from "@/types/producto";

export type TipoNotificacion =
  "listo" | "entendido" | "entrada" | "comentario" | "devolucion" | "agotado" | "recordatorio";

export interface Notificacion {
  id: string;
  tipo: TipoNotificacion;
  titulo: string;
  detalle?: string;
  fecha: string;
  /** A dónde lleva al tocarla (sin esto solo se marca como leída). */
  href?: string;
  leida: boolean;
}

/**
 * Limpieza automática para no acumular basura: las no leídas se borran solas al mes y las
 * leídas a los 15 días de leerlas.
 */
export const DIAS_NO_LEIDAS = 30;
export const DIAS_LEIDAS = 15;
/** La campanita muestra solo las más nuevas; la pestaña Notificaciones, todas. */
const MAXIMO_CAMPANITA = 30;
const DIA_MS = 86_400_000;

const agotado = (p: Producto) =>
  unidadesDisponibles(p.stock, p.fraccionable?.unidadesPorPaquete) <= 0;

/**
 * Lleva la cuenta de desde cuándo está agotado cada producto: así el aviso sale una sola vez
 * cuando llega a cero, y si se vuelve a agotar después de reabastecer, sale de nuevo.
 */
function sincronizarAgotados(ahora: Date) {
  const a = almacen();
  for (const p of a.productos) {
    if (p.activo && agotado(p)) a.agotadoDesde[p.id] ??= ahora.toISOString();
    else delete a.agotadoDesde[p.id];
  }
}

function avisosDe(rol: Rol, usuario: string, ahora: Date): Omit<Notificacion, "leida">[] {
  const a = almacen();
  if (rol === "empleado") {
    const listos = a.procesos
      .filter((p) => p.estado === "listo")
      .map((p) => {
        const que = p.tipo === "tramite" ? p.tramiteNombre : `${p.equipo} (servicio técnico)`;
        const fecha = p.listoDesde ?? p.fechaIngreso;
        return {
          id: `listo-${p.id}-${fecha}`,
          tipo: "listo" as const,
          titulo: `Listo para entregar: ${p.cliente.nombre}`,
          detalle: `${que} · avisa al cliente`,
          fecha,
          href: `/empleado/seguimiento/${p.tipo === "tramite" ? "tramites" : "servicios"}`,
        };
      });
    const entendidos = a.comentarios
      .filter((c) => c.deUsuario === usuario && c.entendido)
      .map((c) => ({
        id: `entendido-${c.id}`,
        tipo: "entendido" as const,
        titulo: `${c.para === "paola" ? "Paola" : "Oscar"} marcó tu comentario como entendido`,
        detalle: c.mensaje.length > 80 ? `${c.mensaje.slice(0, 80)}…` : c.mensaje,
        fecha: c.entendido!,
      }));
    return [...listos, ...entendidos];
  }

  if (rol !== "paola" && rol !== "oscar") return [];
  const base = `/${rol}`;
  const categorias = new Set(CATEGORIAS_DE[rol]);
  const porId = new Map(a.productos.map((p) => [p.id, p]));

  const entradas = a.entradas
    .filter((e) => e.tipo === (rol === "paola" ? "tramite" : "servicio") && !e.descartada)
    .map((e) => ({
      id: `entrada-${e.id}`,
      tipo: "entrada" as const,
      titulo: `${e.enviadaPor} envió una entrada: ${e.cliente.nombre}`,
      detalle: e.tipo === "tramite" ? e.tramiteNombre : `${e.equipo} · ${e.falla}`,
      fecha: e.fecha,
      href: `${base}/${rol === "paola" ? "tramites" : "servicios"}/entradas`,
      _leida: e.leida,
    }));
  const comentarios = a.comentarios
    .filter((c) => c.para === rol)
    .map((c) => ({
      id: `comentario-${c.id}`,
      tipo: "comentario" as const,
      titulo: `Comentario de ${c.de}`,
      detalle: c.mensaje.length > 80 ? `${c.mensaje.slice(0, 80)}…` : c.mensaje,
      fecha: c.fecha,
      href: `${base}/comentarios`,
      _leida: !!c.visto,
    }));
  const devoluciones = a.devoluciones
    .map((d) => {
      const mias = d.devuelto.filter((l) => {
        const p = porId.get(l.productoId);
        return p && categorias.has(p.categoria);
      });
      if (mias.length === 0) return null;
      const defectuosos = mias.filter((l) => l.estado === "defectuoso").length;
      return {
        id: `devolucion-${d.id}`,
        tipo: "devolucion" as const,
        titulo: `${d.atendio} registró una devolución`,
        detalle:
          mias.map((l) => `${l.cantidad} × ${l.nombre}`).join(", ") +
          (defectuosos ? " · defectuoso: se creó un reclamo al proveedor" : ""),
        fecha: d.fecha,
        href: rol === "paola" ? `${base}/devoluciones` : undefined,
      };
    })
    .filter((x) => x !== null);
  const agotados = Object.entries(a.agotadoDesde)
    .map(([id, fecha]) => ({ p: porId.get(id), fecha }))
    .filter(({ p }) => p && categorias.has(p.categoria))
    .map(({ p, fecha }) => ({
      id: `agotado-${p!.id}-${fecha}`,
      tipo: "agotado" as const,
      titulo: `Se agotó: ${p!.nombre}`,
      detalle: "Revisa si hay que pedirlo al proveedor",
      fecha,
      href: rol === "paola" ? `${base}/pedidos` : `${base}/tecnologia/inventario`,
    }));
  // Recordatorios que ya tocan: mientras no los marque, cada cierto tiempo sale un aviso nuevo.
  const recordatorios = a.recordatorios
    .filter((r) => r.dueno === rol && toca(r, ahora))
    .map((r) => {
      const { numero, fecha } = insistencia(r, ahora);
      return {
        id: `recordatorio-${r.id}-${r.vez}-${numero}`,
        tipo: "recordatorio" as const,
        titulo: `Recordatorio: ${r.titulo}`,
        detalle: r.nota ?? `${textoInsistir(r.insistirHoras)} hasta que lo marques como hecho`,
        fecha,
        href: `${base}/recordatorios`,
      };
    });
  return [...entradas, ...comentarios, ...devoluciones, ...agotados, ...recordatorios];
}

const haceDias = (ahora: Date, dias: number) =>
  new Date(ahora.getTime() - dias * DIA_MS).toISOString();

/** Quita lo guardado de avisos que ya no pueden salir (para que no crezca sin fin). */
function podar(registro: Record<string, string> | undefined, desde: string) {
  return Object.fromEntries(Object.entries(registro ?? {}).filter(([, f]) => f >= desde));
}

/**
 * Todos los avisos vigentes de este usuario, los más nuevos primero. No salen los que eliminó,
 * las no leídas de hace más de un mes ni las leídas hace más de 15 días.
 */
export function todasLasNotificaciones(
  rol: Rol,
  usuario: string,
  ahora = new Date(),
): Notificacion[] {
  sincronizarAgotados(ahora);
  const a = almacen();
  const leidas = a.notificacionesLeidas[usuario] ?? {};
  const eliminadas = a.notificacionesEliminadas[usuario] ?? {};
  const desdeNoLeidas = haceDias(ahora, DIAS_NO_LEIDAS);
  const desdeLeidas = haceDias(ahora, DIAS_LEIDAS);
  return (
    avisosDe(rol, usuario, ahora)
      // Las fechas vienen con distintos husos ("-06:00", "Z"): se pasan todas a UTC para compararlas.
      .map((n) => ({ ...n, fecha: new Date(n.fecha).toISOString() }))
      .filter((n) => !eliminadas[n.id])
      .flatMap(({ _leida, ...n }: Omit<Notificacion, "leida"> & { _leida?: boolean }) => {
        // Lo que ya abrió en su pantalla (una entrada, un comentario) cuenta como leído desde su fecha.
        const leidaEn = leidas[n.id] ?? (_leida ? n.fecha : undefined);
        if (leidaEn ? leidaEn < desdeLeidas : n.fecha < desdeNoLeidas) return [];
        return [{ ...n, leida: !!leidaEn }];
      })
      .sort((x, y) => y.fecha.localeCompare(x.fecha))
  );
}

/** Avisos de la campanita de este usuario (los más nuevos) y cuántos hay sin leer en total. */
export function listarNotificaciones(
  rol: Rol,
  usuario: string,
  ahora = new Date(),
): { lista: Notificacion[]; sinLeer: number; total: number } {
  const todas = todasLasNotificaciones(rol, usuario, ahora);
  return {
    lista: todas.slice(0, MAXIMO_CAMPANITA),
    sinLeer: todas.filter((n) => !n.leida).length,
    total: todas.length,
  };
}

export function notificacionesSinLeer(rol: Rol, usuario: string, ahora = new Date()): number {
  return listarNotificaciones(rol, usuario, ahora).sinLeer;
}

/** Ids pedidos que de verdad son avisos vigentes de este usuario (o todos los que cumplen `filtro`). */
function idsPropios(
  rol: Rol,
  usuario: string,
  ids: string[] | ((n: Notificacion) => boolean),
  ahora: Date,
) {
  const vigentes = todasLasNotificaciones(rol, usuario, ahora);
  return typeof ids === "function"
    ? vigentes.filter(ids).map((n) => n.id)
    : ids.filter((id) => vigentes.some((n) => n.id === id));
}

/** Marca como leídas las indicadas, o todas. Cada usuario las suyas. */
export function marcarNotificacionesLeidas(
  rol: Rol,
  usuario: string,
  ids: string[] | "todas",
  ahora = new Date(),
) {
  const a = almacen();
  const nuevas = idsPropios(rol, usuario, ids === "todas" ? (n) => !n.leida : ids, ahora);
  const registro = podar(
    a.notificacionesLeidas[usuario],
    haceDias(ahora, DIAS_NO_LEIDAS + DIAS_LEIDAS),
  );
  for (const id of nuevas) registro[id] ??= ahora.toISOString();
  a.notificacionesLeidas[usuario] = registro;
}

/** Elimina las indicadas, o todas las leídas. Ya no vuelven a salir. Devuelve cuántas. */
export function eliminarNotificaciones(
  rol: Rol,
  usuario: string,
  ids: string[] | "leidas",
  ahora = new Date(),
): number {
  const a = almacen();
  const quitar = idsPropios(rol, usuario, ids === "leidas" ? (n) => n.leida : ids, ahora);
  // Un aviso eliminado no puede volver a salir pasado el mes: ahí ya se puede olvidar.
  const registro = podar(
    a.notificacionesEliminadas[usuario],
    haceDias(ahora, DIAS_NO_LEIDAS + DIAS_LEIDAS),
  );
  for (const id of quitar) registro[id] = ahora.toISOString();
  a.notificacionesEliminadas[usuario] = registro;
  return quitar.length;
}
