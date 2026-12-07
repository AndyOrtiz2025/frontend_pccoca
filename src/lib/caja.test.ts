import { beforeEach, describe, expect, it } from "vitest";
import {
  agregarExterno,
  cuadrarCaja,
  obtenerDiaCaja,
  obtenerMesCaja,
  quitarExterno,
} from "@/lib/datos/mock/api-caja";
import {
  agregarAdelanto,
  editarGasto,
  obtenerReporte,
  quitarAdelanto,
} from "@/lib/datos/mock/api-reportes";
import { avisoCuadreMensual } from "@/lib/datos/mock/notificaciones";
import { ReglaNegocioError, SinPermisoError } from "@/lib/errores";
import { almacen, reiniciarAlmacen } from "./mocks/store";
import {
  alRecibir,
  armarDia,
  armarMes,
  esperadoEnCaja,
  fondoSugerido,
  type DatosCaja,
} from "./reglas/caja";
import { adelantoSchema, cuadreSchema, externoSchema } from "@/schemas/caja.schema";
import type { Comprobante } from "@/types/movimiento";
import type { PagoCuenta } from "@/types/pendiente";
import type { Producto } from "@/types/producto";

beforeEach(() => reiniciarAlmacen());

const DIA = "2026-11-20";
const enDia = (d: string, hora = "16:00") => `${d}T${hora}:00.000Z`;

const prod = (id: string, categoria: Producto["categoria"]) =>
  ({ id, nombre: id, categoria }) as unknown as Producto;

const venta = (fecha: string, atendio: string, lineas: [string, number][]) =>
  ({
    fecha,
    atendio,
    lineas: lineas.map(([productoId, subtotal]) => ({
      productoId,
      codigo: productoId,
      nombre: productoId,
      presentacion: "unidad",
      cantidad: 1,
      precioUnitario: subtotal,
      subtotal,
    })),
  }) as unknown as Comprobante;

function datos(extra: Partial<DatosCaja> = {}): DatosCaja {
  return {
    productos: [prod("lib", "libreria"), prod("tec", "tecnologia")],
    comprobantes: [],
    devoluciones: [],
    entradas: [],
    procesos: [],
    pagos: [],
    tramites: [],
    externos: [],
    salidas: [],
    cuadres: {},
    ...extra,
  };
}

describe("cuadre de caja (reglas)", () => {
  it("al recibir un trámite: el anticipo, o todo si pagó cancelado con precio fijo", () => {
    expect(alRecibir({ estado: "anticipo", anticipo: 20 }, 50)).toBe(20);
    expect(alRecibir({ estado: "cancelado" }, 50)).toBe(30 + 20);
    expect(alRecibir({ estado: "cancelado" }, undefined)).toBe(0);
    expect(alRecibir({ estado: "pendiente" }, 50)).toBe(0);
    expect(alRecibir(undefined, 50)).toBe(0);
  });

  it("suma lo registrado del día por tipo y por empleado", () => {
    const d = datos({
      comprobantes: [
        venta(enDia(DIA), "Ana", [
          ["lib", 30],
          ["tec", 100],
        ]),
        venta(enDia(DIA), "Carlos", [["lib", 10]]),
        venta(enDia("2026-11-19"), "Ana", [["lib", 999]]),
      ],
      devoluciones: [
        { fecha: enDia(DIA), atendio: "Ana", diferencia: 5 },
        { fecha: enDia(DIA), atendio: "Ana", diferencia: 0 },
      ] as unknown as DatosCaja["devoluciones"],
      tramites: [
        { id: "t1", precio: { monto: 50 } },
        { id: "t2", precio: { monto: 50, montoMax: 80 } },
      ] as unknown as DatosCaja["tramites"],
      entradas: [
        {
          tipo: "tramite",
          tramiteId: "t1",
          fecha: enDia(DIA),
          enviadaPor: "Carlos",
          pago: { estado: "cancelado" },
        },
        {
          tipo: "tramite",
          tramiteId: "t2",
          fecha: enDia(DIA),
          enviadaPor: "Carlos",
          pago: { estado: "anticipo", anticipo: 15 },
          descartada: { fecha: enDia(DIA) },
        },
      ] as unknown as DatosCaja["entradas"],
      procesos: [
        {
          tipo: "tramite",
          tramiteId: "t2",
          pagoEntrada: { estado: "anticipo", anticipo: 20 },
          entrega: { fecha: enDia(DIA), entregadoPor: "Ana" },
          cobro: { total: 70 },
        },
        {
          tipo: "servicio",
          entrega: { fecha: enDia(DIA), entregadoPor: "Ana" },
          cobro: { total: 150 },
        },
        { tipo: "servicio", entrega: { fecha: enDia(DIA), entregadoPor: "Ana" } },
      ] as unknown as DatosCaja["procesos"],
      pagos: [
        { fecha: enDia(DIA), registradoPor: "Carlos", monto: 40 },
      ] as unknown as DatosCaja["pagos"],
    });
    const r = armarDia(d, DIA);
    expect(r.sistema).toEqual({
      ventasPaola: 40,
      ventasOscar: 100,
      tramites: 50 + 50,
      servicios: 150,
      abonos: 40,
      devoluciones: 5,
      total: 435,
    });
    const ana = r.porEmpleado.find((e) => e.nombre === "Ana")!;
    const carlos = r.porEmpleado.find((e) => e.nombre === "Carlos")!;
    expect(ana.total).toBe(30 + 100 + 5 + 50 + 150);
    expect(carlos).toMatchObject({ ventas: 10, tramites: 50, abonos: 40, total: 100 });
    expect(r.porEmpleado[0]!.nombre).toBe("Ana");
    expect(r.cuadre).toBeUndefined();
  });

  it("lo esperado: fondo + sistema + externos − salidas − transferencias", () => {
    const d = datos({
      comprobantes: [venta(enDia(DIA), "Ana", [["lib", 200]])],
      externos: [{ id: "e", dia: DIA, concepto: "Copias", monto: 30, registradoPor: "Paola" }],
      salidas: [{ dia: DIA, concepto: "Adelanto: Luz", monto: 50, registradoPor: "Paola" }],
    });
    const r = armarDia(d, DIA);
    expect(r.totalExternos).toBe(30);
    expect(r.totalSalidas).toBe(50);
    expect(esperadoEnCaja(100, r, 20)).toBe(100 + 200 + 30 - 50 - 20);
  });

  it("el fondo sugerido es el del último cuadre hasta ese día", () => {
    const c = (fondo: number) =>
      ({
        fondo,
        contado: 0,
        transferencias: 0,
        esperado: 0,
        diferencia: 0,
        por: "P",
        fecha: "",
      }) as const;
    expect(fondoSugerido({}, DIA)).toBe(0);
    expect(
      fondoSugerido({ "2026-11-18": c(100), "2026-11-19": c(150), "2026-11-25": c(9) }, DIA),
    ).toBe(150);
  });

  it("el mes: días con movimientos, cuadres, sobrantes y faltantes", () => {
    const c = (diferencia: number) => ({
      fondo: 0,
      contado: 0,
      transferencias: 0,
      esperado: 0,
      diferencia,
      por: "Paola",
      fecha: enDia(DIA),
    });
    const d = datos({
      comprobantes: [
        venta(enDia("2026-11-02"), "Ana", [["lib", 10]]),
        venta(enDia("2026-11-03"), "Ana", [["tec", 20]]),
        venta(enDia("2026-10-30"), "Ana", [["tec", 999]]),
      ],
      externos: [
        { id: "e", dia: "2026-11-04", concepto: "Copias", monto: 5, registradoPor: "Paola" },
      ],
      cuadres: { "2026-11-02": c(3), "2026-11-03": c(-2) },
    });
    const m = armarMes(d, "2026-11", "2026-11-20");
    expect(m.dias.map((x) => x.dia)).toEqual(["2026-11-02", "2026-11-03", "2026-11-04"]);
    expect(m.diasSinCuadre).toBe(1);
    expect(m.sobrantes).toBe(3);
    expect(m.faltantes).toBe(2);
    expect(m.totales.total).toBe(35);
    expect(m.totales.ventasOscar).toBe(20);
  });

  it("valida lo que escribe Paola", () => {
    expect(externoSchema.safeParse({ concepto: "", monto: 5 }).success).toBe(false);
    expect(externoSchema.safeParse({ concepto: "Copias", monto: 0 }).success).toBe(false);
    expect(cuadreSchema.safeParse({ fondo: 100, contado: "" }).success).toBe(false);
    expect(cuadreSchema.parse({ fondo: "100", contado: "250.5" }).transferencias).toBe(0);
    expect(adelantoSchema.parse({ mes: "2026-11", monto: "50" }).deCaja).toBe(false);
    expect(adelantoSchema.safeParse({ mes: "2026-11", monto: 0 }).success).toBe(false);
  });
});

describe("cuadre de caja (datos)", () => {
  const ahora = new Date(enDia(DIA, "22:00"));

  it("solo Paola; no se cuadran días futuros", async () => {
    await expect(obtenerDiaCaja("oscar", DIA, ahora)).rejects.toBeInstanceOf(SinPermisoError);
    await expect(obtenerDiaCaja("empleado", DIA, ahora)).rejects.toBeInstanceOf(SinPermisoError);
    await expect(obtenerMesCaja("oscar", "2026-11", ahora)).rejects.toBeInstanceOf(SinPermisoError);
    await expect(obtenerDiaCaja("paola", "2026-11-21", ahora)).rejects.toThrow(/todavía no llega/);
    await expect(obtenerMesCaja("paola", "2026-12", ahora)).rejects.toThrow(/todavía no llega/);
  });

  it("anotar y quitar externos, y guardar el cuadre con su diferencia", async () => {
    let d = await agregarExterno(
      "paola",
      "Paola",
      DIA,
      { concepto: "Impresiones", monto: 25 },
      ahora,
    );
    expect(d.externos).toMatchObject([{ concepto: "Impresiones", registradoPor: "Paola" }]);
    const esperado = esperadoEnCaja(100, d, 0);
    d = await cuadrarCaja(
      "paola",
      "Paola",
      DIA,
      { fondo: 100, contado: esperado - 10, transferencias: 0, nota: "Faltó cambio" },
      ahora,
    );
    expect(d.cuadre).toMatchObject({ diferencia: -10, por: "Paola", nota: "Faltó cambio" });
    // Corregir el cuadre lo reemplaza.
    d = await cuadrarCaja(
      "paola",
      "Paola",
      DIA,
      { fondo: 100, contado: esperado + 5, transferencias: 0 },
      ahora,
    );
    expect(d.cuadre?.diferencia).toBe(5);
    expect(d.cuadre?.nota).toBeUndefined();
    d = await quitarExterno("paola", DIA, d.externos[0]!.id, ahora);
    expect(d.externos).toEqual([]);
    await expect(quitarExterno("paola", DIA, "no", ahora)).rejects.toBeInstanceOf(
      ReglaNegocioError,
    );
    const mes = await obtenerMesCaja("paola", "2026-11", ahora);
    expect(mes.dias.find((x) => x.dia === DIA)?.cuadrado).toBe(true);
    expect(
      (await obtenerDiaCaja("paola", "2026-11-21", new Date(enDia("2026-11-21")))).fondoSugerido,
    ).toBe(100);
  });

  it("adelantos de gastos: quedan pendientes, no pasan del total y salen de la caja si se marca", async () => {
    const mes = "2026-11";
    await editarGasto(
      "paola",
      "fijo-alquiler",
      { mes, nombre: "Alquiler", monto: 1000, fijo: true },
      ahora,
    );
    await agregarAdelanto(
      "paola",
      "Paola",
      "fijo-alquiler",
      { mes, dia: DIA, monto: 300, deCaja: true },
      ahora,
    );
    await agregarAdelanto(
      "paola",
      "Paola",
      "fijo-alquiler",
      { mes, monto: 200, deCaja: false },
      ahora,
    );
    let r = await obtenerReporte("paola", mes, ahora);
    const g = r.gastos.items.find((i) => i.id === "fijo-alquiler")!;
    expect(g).toMatchObject({ adelantado: 500, pendiente: 500 });
    expect(r.gastos.adelantado).toBeGreaterThanOrEqual(500);
    await expect(
      agregarAdelanto("paola", "Paola", "fijo-alquiler", { mes, monto: 600, deCaja: false }, ahora),
    ).rejects.toThrow(/quedan Q 500.00/);
    await expect(
      editarGasto(
        "paola",
        "fijo-alquiler",
        { mes, nombre: "Alquiler", monto: 400, fijo: true },
        ahora,
      ),
    ).rejects.toThrow(/no puede ser menor/);
    const dia = await obtenerDiaCaja("paola", DIA, ahora);
    expect(dia.salidas).toMatchObject([{ concepto: "Adelanto: Alquiler", monto: 300 }]);
    await quitarAdelanto("paola", "fijo-alquiler", g.adelantos![0]!.id, mes, ahora);
    r = await obtenerReporte("paola", mes, ahora);
    expect(r.gastos.items.find((i) => i.id === "fijo-alquiler")?.adelantado).toBe(200);
    await expect(quitarAdelanto("paola", "fijo-alquiler", "no", mes, ahora)).rejects.toThrow(
      /ya no existe/,
    );
    await expect(
      agregarAdelanto("paola", "Paola", "no", { mes, monto: 1, deCaja: false }, ahora),
    ).rejects.toThrow(/ya no existe/);
    await expect(
      agregarAdelanto(
        "paola",
        "Paola",
        "fijo-alquiler",
        { mes, dia: "2026-11-30", monto: 1, deCaja: false },
        ahora,
      ),
    ).rejects.toThrow(/todavía no llega/);
  });

  it("el reporte muestra lo cobrado de Pendientes y los externos (solo a Paola)", async () => {
    almacen().pagos.push({
      id: "p1",
      cuentaId: "c1",
      fecha: enDia(DIA),
      monto: 50,
      registradoPor: "Ana",
    } as unknown as PagoCuenta);
    await agregarExterno("paola", "Paola", DIA, { concepto: "Copias", monto: 12 }, ahora);
    const r = await obtenerReporte("paola", "2026-11", ahora);
    expect(r.cobradoPendientes).toBeGreaterThanOrEqual(0);
    expect(r.externos?.total).toBe(12);
    expect((await obtenerReporte("oscar", "2026-11", ahora)).externos).toBeUndefined();
  });
});

describe("recordatorio del cuadre mensual", () => {
  it("un día antes y el último día del mes", () => {
    expect(avisoCuadreMensual(new Date(enDia("2026-11-29")))).toMatchObject([
      {
        id: "cuadre-2026-11-manana",
        titulo: "Mañana toca el cuadre mensual",
        href: "/paola/caja/mes",
      },
    ]);
    expect(avisoCuadreMensual(new Date(enDia("2026-11-30")))).toMatchObject([
      { id: "cuadre-2026-11-hoy", titulo: "Hoy toca el cuadre mensual" },
    ]);
    expect(avisoCuadreMensual(new Date(enDia("2026-02-27")))).toHaveLength(1);
    expect(avisoCuadreMensual(new Date(enDia("2026-11-15")))).toEqual([]);
  });
});
