import { beforeEach, describe, expect, it } from "vitest";
import { obtenerContadores } from "@/lib/datos/mock/api";
import {
  borrarNota,
  crearNota,
  editarNota,
  enviarComentario,
  estadoComentario,
  marcarComentariosVistos,
  marcarEntendido,
  obtenerBandejaComentarios,
  obtenerEnviados,
  obtenerNotas,
} from "@/lib/datos/mock/api-comentarios";
import { almacen, reiniciarAlmacen } from "./mocks/store";
import { comentarioSchema, notaPersonalSchema } from "@/schemas/comentario.schema";
import { ReglaNegocioError, SinPermisoError } from "@/lib/errores";

beforeEach(() => reiniciarAlmacen());

const ahora = new Date("2026-11-28T18:00:00Z");

describe("comentarios", () => {
  it("el empleado manda; le llega solo a quien va dirigido", async () => {
    await enviarComentario(
      "empleado",
      "carlos",
      "Carlos",
      { para: "oscar", mensaje: "Falta cable HDMI" },
      ahora,
    );
    const oscar = await obtenerBandejaComentarios("oscar");
    expect(oscar[0]).toMatchObject({ de: "Carlos", mensaje: "Falta cable HDMI" });
    const paola = await obtenerBandejaComentarios("paola");
    expect(paola.some((c) => c.mensaje === "Falta cable HDMI")).toBe(false);
    expect(paola.every((c) => c.para === "paola")).toBe(true);
  });

  it("solo el empleado manda y solo Paola u Oscar tienen bandeja", async () => {
    await expect(
      enviarComentario("paola", "paola", "Paola", { para: "oscar", mensaje: "Hola" }),
    ).rejects.toBeInstanceOf(SinPermisoError);
    await expect(obtenerBandejaComentarios("empleado")).rejects.toBeInstanceOf(SinPermisoError);
    await expect(marcarComentariosVistos("empleado")).rejects.toBeInstanceOf(SinPermisoError);
    await expect(obtenerEnviados("paola", "paola")).rejects.toBeInstanceOf(SinPermisoError);
  });

  it("el contador del menú baja al abrir la bandeja", async () => {
    expect((await obtenerContadores("paola")).comentarios).toBe(2);
    expect((await obtenerContadores("oscar")).comentarios).toBe(1);
    expect(await marcarComentariosVistos("paola", ahora)).toBe(2);
    expect((await obtenerContadores("paola")).comentarios).toBe(0);
    // Los de Oscar no se tocan.
    expect((await obtenerContadores("oscar")).comentarios).toBe(1);
    expect(await marcarComentariosVistos("paola")).toBe(0);
  });

  it("el empleado ve sus enviados con estado: Enviado → Visto → Entendido", async () => {
    const c = await enviarComentario(
      "empleado",
      "ana",
      "Ana",
      { para: "paola", mensaje: "Se acabó el pegamento" },
      ahora,
    );
    const estado = async () =>
      (await obtenerEnviados("empleado", "ana")).find((x) => x.id === c.id)?.estado;
    expect(await estado()).toBe("enviado");
    await marcarComentariosVistos("paola");
    expect(await estado()).toBe("visto");
    await marcarEntendido("paola", c.id);
    expect(await estado()).toBe("entendido");
    // Carlos no ve los de Ana.
    expect((await obtenerEnviados("empleado", "carlos")).some((x) => x.id === c.id)).toBe(false);
  });

  it("Entendido marca también visto; Oscar no puede tocar los de Paola", async () => {
    await marcarEntendido("paola", "cm-1", ahora);
    const c = almacen().comentarios.find((x) => x.id === "cm-1")!;
    expect(c.visto).toBe(ahora.toISOString());
    expect(c.entendido).toBe(ahora.toISOString());
    expect(estadoComentario(c)).toBe("entendido");
    await expect(marcarEntendido("oscar", "cm-2")).rejects.toBeInstanceOf(ReglaNegocioError);
    await expect(marcarEntendido("paola", "no")).rejects.toThrow(/no existe/);
  });

  it("valida el comentario", () => {
    expect(comentarioSchema.safeParse({ para: "paola", mensaje: "ok" }).success).toBe(false);
    expect(comentarioSchema.safeParse({ para: "x", mensaje: "Hola Paola" }).success).toBe(false);
    expect(comentarioSchema.safeParse({ para: "oscar", mensaje: "x".repeat(501) }).success).toBe(
      false,
    );
  });
});

describe("block de notas", () => {
  it("cada quien ve solo sus notas, la editada más reciente primero", async () => {
    await crearNota("paola", { titulo: "Nueva", contenido: "Algo" }, ahora);
    const paola = await obtenerNotas("paola");
    expect(paola.map((n) => n.titulo)).toEqual(["Nueva", "Pedidos de diciembre"]);
    expect((await obtenerNotas("oscar")).map((n) => n.titulo)).toEqual(["Repuestos por cotizar"]);
    await expect(obtenerNotas("empleado")).rejects.toBeInstanceOf(SinPermisoError);
  });

  it("busca en el título y en el contenido, sin importar tildes", async () => {
    expect((await obtenerNotas("paola", "navidenos")).map((n) => n.id)).toEqual(["np-1"]);
    expect((await obtenerNotas("paola", "DICIEMBRE")).map((n) => n.id)).toEqual(["np-1"]);
    expect(await obtenerNotas("paola", "cargador")).toEqual([]);
  });

  it("edita y borra; no se tocan las notas del otro", async () => {
    await editarNota("paola", "np-1", { titulo: "Pedidos", contenido: "Folders" }, ahora);
    expect(almacen().notas.find((n) => n.id === "np-1")).toMatchObject({
      titulo: "Pedidos",
      editada: ahora.toISOString(),
    });
    await expect(editarNota("paola", "np-2", { titulo: "x", contenido: "y" })).rejects.toThrow(
      /ya no existe/,
    );
    await expect(borrarNota("oscar", "np-1")).rejects.toThrow(/ya no existe/);
    await borrarNota("paola", "np-1");
    expect(almacen().notas.some((n) => n.id === "np-1")).toBe(false);
  });

  it("máximo 300 notas por persona", async () => {
    almacen().notas = Array.from({ length: 300 }, (_, i) => ({
      id: `n${i}`,
      dueno: "oscar" as const,
      titulo: "x",
      contenido: "y",
      creada: "",
      editada: "",
    }));
    await expect(crearNota("oscar", { titulo: "x", contenido: "y" })).rejects.toThrow(/300/);
    await crearNota("paola", { titulo: "x", contenido: "y" });
  });

  it("valida título y contenido", () => {
    expect(notaPersonalSchema.safeParse({ titulo: " ", contenido: "a" }).success).toBe(false);
    expect(notaPersonalSchema.safeParse({ titulo: "a", contenido: "" }).success).toBe(false);
    expect(notaPersonalSchema.safeParse({ titulo: "x".repeat(81), contenido: "a" }).success).toBe(
      false,
    );
    expect(notaPersonalSchema.safeParse({ titulo: "a", contenido: "x".repeat(2001) }).success).toBe(
      false,
    );
  });
});
