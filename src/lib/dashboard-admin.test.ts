import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cambiarEstadoProceso,
  marcarEntregado,
  obtenerContadores,
  registrarVenta,
} from "@/lib/datos/mock/api";
import { marcarEntendido } from "@/lib/datos/mock/api-comentarios";
import { obtenerDashboard, resumenDelDia } from "@/lib/datos/mock/api-dashboard";
import { diaDeGuatemala } from "./fechas";
import { almacen, reiniciarAlmacen } from "./mocks/store";
import {
  listarNotificaciones,
  marcarNotificacionesLeidas,
  notificacionesSinLeer,
} from "@/lib/datos/mock/notificaciones";
import { SinPermisoError } from "@/lib/errores";

// Las ventas de prueba son de "hace X minutos": a medianoche algunas caerían en ayer. Se fija el
// reloj al mediodía de hoy en Guatemala para que la prueba dé lo mismo a cualquier hora.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], shouldAdvanceTime: true });
  vi.setSystemTime(new Date(`${diaDeGuatemala(new Date())}T18:00:00Z`));
  reiniciarAlmacen();
});
afterEach(() => vi.useRealTimers());

const id = (codigo: string) => almacen().productos.find((p) => p.codigo === codigo)!.id;

describe("dashboard de Paola y Oscar", () => {
  it("solo Paola y Oscar", async () => {
    await expect(obtenerDashboard("empleado")).rejects.toBeInstanceOf(SinPermisoError);
  });

  it("ventas de hoy por línea y por empleado", async () => {
    await registrarVenta(
      [
        { productoId: id("TEC-0012"), tipo: "venta", presentacion: "unidad", cantidad: 1 },
        { productoId: id("LIB-0061"), tipo: "venta", presentacion: "unidad", cantidad: 2 },
      ],
      { usuario: "ana", nombre: "Ana" },
    );
    const paola = await obtenerDashboard("paola");
    const oscar = await obtenerDashboard("oscar");
    // Las de prueba de hoy son de Librería (Q 86 Carlos + Q 16 Ana) + Q 4 de lapiceros.
    expect(paola.hoy).toEqual({ total: 106, ventas: 5 });
    expect(oscar.hoy).toEqual({ total: 65, ventas: 1 });
    expect(paola.resumen.porEmpleado).toEqual([
      { nombre: "Carlos", total: 86, ventas: 3 },
      { nombre: "Ana", total: 20, ventas: 2 },
    ]);
    expect(oscar.resumen.porEmpleado).toEqual([{ nombre: "Ana", total: 65, ventas: 1 }]);
    expect(oscar.resumen.productos[0]).toMatchObject({ nombre: "Memoria USB 32GB", cantidad: 1 });
  });

  it("en proceso, entradas, comentarios, stock bajo, reclamos", async () => {
    const d = await obtenerDashboard("paola");
    expect(d.enProceso.listos).toBe(1);
    expect(d.entradasSinLeer).toBeGreaterThan(0);
    expect(d.comentariosPorAtender).toBe(2);
    expect(d.stockBajo[0]?.unidades).toBe(0);
    expect(d.stockBajo.every((p) => !p.codigo.startsWith("TEC"))).toBe(true);
    expect(d.reclamosPendientes).toBe(1);
    expect(
      (await obtenerDashboard("oscar")).stockBajo.every((p) => p.codigo.startsWith("TEC")),
    ).toBe(true);
  });

  it("resumen de días anteriores; un día futuro muestra hoy", async () => {
    const ahora = new Date();
    const hace5 = diaDeGuatemala(new Date(ahora.getTime() - 5 * 86_400_000));
    const r = resumenDelDia("paola", hace5);
    expect(r.consumos).toEqual([
      {
        nombre: "Hojas carta 75g (resma)",
        cantidad: 1,
        motivo: "Impresiones del negocio",
        registradoPor: "Carlos",
      },
    ]);
    expect((await obtenerDashboard("paola", hace5)).resumen.dia).toBe(hace5);
    expect((await obtenerDashboard("paola", "2999-01-01")).resumen.dia).toBe(diaDeGuatemala(ahora));
    expect((await obtenerDashboard("paola", "basura")).resumen.dia).toBe(diaDeGuatemala(ahora));
  });
});

describe("entregados del día", () => {
  it("Paola ve sus trámites entregados y Oscar sus servicios", async () => {
    const p = almacen().procesos.find((x) => x.estado === "en_proceso" && x.tipo === "tramite")!;
    const antesPaola = (await obtenerDashboard("paola")).resumen.entregados.length;
    const antesOscar = (await obtenerDashboard("oscar")).resumen.entregados.length;
    await cambiarEstadoProceso("paola", p.id, "listo");
    await marcarEntregado(p.id, "Carlos");
    const paola = (await obtenerDashboard("paola")).resumen.entregados;
    expect(paola).toHaveLength(antesPaola + 1);
    expect(paola.at(-1)).toMatchObject({
      id: p.id,
      cliente: p.cliente.nombre,
      entregadoPor: "Carlos",
    });
    expect((await obtenerDashboard("oscar")).resumen.entregados).toHaveLength(antesOscar);
  });
});

describe("notificaciones (campanita)", () => {
  it("al empleado le llega lo que queda listo para entregar", async () => {
    const antes = notificacionesSinLeer("empleado", "carlos");
    const antesAna = notificacionesSinLeer("empleado", "ana");
    const p = almacen().procesos.find((x) => x.estado === "en_proceso" && x.tipo === "tramite")!;
    await cambiarEstadoProceso("paola", p.id, "listo");
    const { lista, sinLeer } = listarNotificaciones("empleado", "carlos");
    expect(sinLeer).toBe(antes + 1);
    expect(lista[0]).toMatchObject({ tipo: "listo", leida: false });
    expect(lista[0]?.titulo).toContain(p.cliente.nombre);
    // Cada empleado tiene sus leídas.
    marcarNotificacionesLeidas("empleado", "carlos", [lista[0]!.id]);
    expect(notificacionesSinLeer("empleado", "carlos")).toBe(antes);
    expect(notificacionesSinLeer("empleado", "ana")).toBe(antesAna + 1);
    expect((await obtenerContadores("empleado", "carlos")).notificaciones).toBe(antes);
  });

  it("al que mandó el comentario le avisa cuando lo entienden", async () => {
    const antes = notificacionesSinLeer("empleado", "ana");
    await marcarEntendido("paola", "cm-2");
    const n = listarNotificaciones("empleado", "ana").lista.find((x) => x.tipo === "entendido");
    expect(n?.titulo).toBe("Paola marcó tu comentario como entendido");
    expect(notificacionesSinLeer("empleado", "ana")).toBe(antes + 1);
  });

  it("Paola: entradas y comentarios (se leen al abrirlos en su pantalla) y agotados", async () => {
    const { lista } = listarNotificaciones("paola", "paola");
    const tipos = new Set(lista.map((n) => n.tipo));
    expect(tipos).toEqual(new Set(["entrada", "comentario", "agotado", "recordatorio"]));
    expect(lista.find((n) => n.tipo === "agotado")?.titulo).toMatch(/^Se agotó/);
    // Oscar no ve lo de Paola.
    expect(
      listarNotificaciones("oscar", "oscar").lista.every((n) => !n.titulo.includes("Regla")),
    ).toBe(true);
    // Abrir la bandeja de comentarios = leído.
    almacen().comentarios.forEach((c) => (c.visto = new Date().toISOString()));
    expect(
      listarNotificaciones("paola", "paola").lista.filter(
        (n) => n.tipo === "comentario" && !n.leida,
      ),
    ).toEqual([]);
  });

  it("agotado: avisa una vez, y otra vez si se vuelve a agotar", () => {
    const agot = () =>
      listarNotificaciones("paola", "paola").lista.filter(
        (n) => n.titulo === "Se agotó: Regla 30 cm",
      );
    const primero = agot()[0]!.id;
    expect(agot()[0]!.id).toBe(primero);
    const p = almacen().productos.find((x) => x.codigo === "LIB-0070")!;
    p.stock = { tipo: "simple", disponible: 5 };
    expect(agot()).toEqual([]);
    p.stock = { tipo: "simple", disponible: 0 };
    const despues = new Date(Date.now() + 60_000);
    expect(
      listarNotificaciones("paola", "paola", despues).lista.some(
        (n) => n.titulo === "Se agotó: Regla 30 cm" && n.id !== primero,
      ),
    ).toBe(true);
  });

  it("devoluciones de sus productos le llegan a quien corresponde", () => {
    almacen().devoluciones.push({
      id: "d1",
      numero: "D-000001",
      fecha: new Date().toISOString(),
      atendio: "Carlos",
      usuario: "carlos",
      fechaCompra: diaDeGuatemala(new Date()),
      dias: 0,
      devuelto: [
        {
          productoId: id("TEC-0012"),
          codigo: "TEC-0012",
          nombre: "Memoria USB 32GB",
          presentacion: "unidad",
          cantidad: 1,
          precioUnitario: 65,
          subtotal: 65,
          estado: "defectuoso",
        },
      ],
      saldo: 65,
      llevo: [],
      totalLlevo: 65,
      diferencia: 0,
    });
    const o = listarNotificaciones("oscar", "oscar").lista.find((n) => n.tipo === "devolucion");
    expect(o?.detalle).toContain("reclamo al proveedor");
    expect(listarNotificaciones("paola", "paola").lista.some((n) => n.tipo === "devolucion")).toBe(
      false,
    );
  });

  it("marcar todo como leído", () => {
    expect(notificacionesSinLeer("paola", "paola")).toBeGreaterThan(0);
    marcarNotificacionesLeidas("paola", "paola", "todas");
    expect(notificacionesSinLeer("paola", "paola")).toBe(0);
    // Ids que no son suyos no se guardan.
    marcarNotificacionesLeidas("oscar", "oscar", ["entrada-algo-de-paola"]);
    expect(almacen().notificacionesLeidas.oscar).toEqual({});
  });

  it("quien no es empleado, Paola ni Oscar no recibe avisos", () => {
    expect(listarNotificaciones("otro" as never, "x").lista).toEqual([]);
  });
});
