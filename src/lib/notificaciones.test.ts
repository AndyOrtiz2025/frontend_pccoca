import { beforeEach, describe, expect, it } from "vitest";
import { almacen, reiniciarAlmacen } from "./mocks/store";
import {
  eliminarNotificaciones,
  listarNotificaciones,
  marcarNotificacionesLeidas,
  todasLasNotificaciones,
} from "@/lib/datos/mock/notificaciones";
import { eliminarAvisosSchema, leidasSchema } from "@/schemas/notificacion.schema";
import { DIAS_LEIDAS, DIAS_NO_LEIDAS } from "@/types/notificacion";

beforeEach(() => {
  reiniciarAlmacen();
  almacen().comentarios = [];
  almacen().entradas = [];
  almacen().agotadoDesde = {};
  almacen().recordatorios = [];
  almacen().productos.forEach((p) => (p.activo = false));
});

const DIA = 86_400_000;
const ahora = new Date("2026-11-29T16:00:00Z");
const hace = (dias: number, desde = ahora) => new Date(desde.getTime() - dias * DIA);

/** Comentarios para Paola: uno por cada "hace N días". */
function comentarios(...dias: number[]) {
  almacen().comentarios = dias.map((d, i) => ({
    id: `c${i}`,
    para: "paola" as const,
    deUsuario: "carlos",
    de: "Carlos",
    mensaje: `Mensaje ${i}`,
    fecha: hace(d).toISOString(),
  }));
}
const ids = (d = ahora) => todasLasNotificaciones("paola", "paola", d).map((n) => n.id);

describe("pestaña de notificaciones", () => {
  it("las no leídas se borran solas al mes", () => {
    comentarios(1, DIAS_NO_LEIDAS - 1, DIAS_NO_LEIDAS + 1);
    expect(ids()).toEqual(["comentario-c0", "comentario-c1"]);
  });

  it("las leídas se borran solas a los 15 días de leerlas", () => {
    comentarios(20);
    marcarNotificacionesLeidas("paola", "paola", ["comentario-c0"], hace(DIAS_LEIDAS - 1));
    expect(todasLasNotificaciones("paola", "paola", ahora)[0]?.leida).toBe(true);
    expect(ids(new Date(ahora.getTime() + 2 * DIA))).toEqual([]);
  });

  it("la campanita muestra 30 y cuenta todas las sin leer", () => {
    comentarios(...Array.from({ length: 35 }, (_, i) => i / 10));
    const r = listarNotificaciones("paola", "paola", ahora);
    expect(r.lista).toHaveLength(30);
    expect([r.total, r.sinLeer]).toEqual([35, 35]);
    expect(ids()).toHaveLength(35);
  });

  it("eliminar: las elegidas o todas las leídas; ya no vuelven", () => {
    comentarios(1, 2, 3);
    expect(eliminarNotificaciones("paola", "paola", ["comentario-c0", "ajena"], ahora)).toBe(1);
    expect(ids()).toEqual(["comentario-c1", "comentario-c2"]);
    marcarNotificacionesLeidas("paola", "paola", ["comentario-c2"], ahora);
    expect(eliminarNotificaciones("paola", "paola", "leidas", ahora)).toBe(1);
    expect(ids()).toEqual(["comentario-c1"]);
    // Cada quien las suyas: Oscar no borra las de Paola.
    expect(eliminarNotificaciones("oscar", "oscar", ["comentario-c1"], ahora)).toBe(0);
    expect(ids()).toEqual(["comentario-c1"]);
  });

  it("lo guardado de avisos viejos se olvida para no acumular basura", () => {
    comentarios(1);
    eliminarNotificaciones("paola", "paola", ["comentario-c0"], hace(60));
    marcarNotificacionesLeidas("paola", "paola", ["comentario-c0"], hace(60));
    almacen().notificacionesEliminadas.paola!["comentario-c0"] = hace(60).toISOString();
    eliminarNotificaciones("paola", "paola", [], ahora);
    expect(almacen().notificacionesEliminadas.paola).toEqual({});
  });

  it("valida lo que manda el navegador", () => {
    expect(leidasSchema.safeParse({ todas: true }).success).toBe(true);
    expect(eliminarAvisosSchema.safeParse({ leidas: true }).success).toBe(true);
    expect(eliminarAvisosSchema.safeParse({ ids: [] }).success).toBe(false);
  });
});
