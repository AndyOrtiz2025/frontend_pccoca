import { beforeEach, describe, expect, it } from "vitest";
import { agregarCargo, registrarVenta } from "@/lib/datos/mock/api";
import {
  agregarGasto,
  editarGasto,
  obtenerReporte,
  quitarGasto,
} from "@/lib/datos/mock/api-reportes";
import { almacen, reiniciarAlmacen } from "./mocks/store";
import {
  armarReporte,
  cobrosDeCargos,
  gastosDelMes,
  mesAnterior,
  nombreMes,
  ultimosMeses,
  type DatosReporte,
} from "./reglas/reportes";
import { gastoSchema } from "@/schemas/reporte.schema";
import type { Cargo, PagoCuenta } from "@/types/pendiente";
import type { Producto } from "@/types/producto";
import { ReglaNegocioError, SinPermisoError } from "@/lib/errores";

beforeEach(() => reiniciarAlmacen());

const prod = (id: string, categoria: Producto["categoria"], precio: number, costo?: number) =>
  ({
    id,
    codigo: id.toUpperCase(),
    nombre: id,
    categoria,
    subcategoria: "x",
    precio,
    costo,
    activo: true,
    stock: { disponible: 10, minimo: 1 },
  }) as unknown as Producto;

const vacio = (extra: Partial<DatosReporte> = {}): DatosReporte => ({
  productos: [
    prod("lib", "libreria", 10, 6),
    prod("tec", "tecnologia", 100, 70),
    prod("var", "varios", 5),
  ],
  comprobantes: [],
  costosVenta: {},
  devoluciones: [],
  cargos: [],
  pagos: [],
  costosCargo: {},
  movimientos: [],
  procesos: [],
  reclamos: [],
  compras: [],
  proveedores: [],
  gastos: [],
  ...extra,
});

const linea = (productoId: string, cantidad: number, precio: number) => ({
  productoId,
  codigo: productoId.toUpperCase(),
  nombre: productoId,
  presentacion: "unidad" as const,
  cantidad,
  precioUnitario: precio,
  subtotal: cantidad * precio,
});

const NOV = "2026-11";
const enNov = "2026-11-15T16:00:00.000Z";
const enOct = "2026-10-15T16:00:00.000Z";

describe("meses", () => {
  it("mes anterior, nombre y lista para el selector", () => {
    expect(mesAnterior("2026-01")).toBe("2025-12");
    expect(mesAnterior("2026-11")).toBe("2026-10");
    expect(nombreMes("2026-11")).toBe("Noviembre 2026");
    expect(ultimosMeses("2026-02", 3)).toEqual(["2026-02", "2026-01", "2025-12"]);
  });
});

describe("ventas y ganancia", () => {
  it("cada quien ve solo sus líneas; la ganancia usa el costo guardado el día de la venta", () => {
    const d = vacio({
      comprobantes: [
        {
          id: "v1",
          numero: "000001",
          fecha: enNov,
          atendio: "Carlos",
          usuario: "carlos",
          lineas: [linea("lib", 3, 10), linea("tec", 1, 100), linea("var", 2, 5)],
          total: 140,
        },
        {
          id: "v0",
          numero: "000002",
          fecha: enOct,
          atendio: "",
          usuario: "",
          lineas: [linea("lib", 1, 10)],
          total: 10,
        },
      ],
      // El día de la venta el cuaderno costaba 5 (hoy cuesta 6).
      costosVenta: { v1: [5, 70, undefined] },
    });
    const p = armarReporte(d, "paola", NOV);
    expect(p.lineas).toEqual([
      { linea: "Librería", monto: 30 },
      { linea: "Productos Varios", monto: 10 },
    ]);
    expect(p.costoVendido).toBe(15);
    expect(p.lineasSinCosto).toBe(1); // "var" no tiene costo
    expect(p.gananciaProductos).toBe(25);
    const o = armarReporte(d, "oscar", NOV);
    expect(o.lineas).toEqual([{ linea: "Tecnología", monto: 100 }]);
    expect(o.gananciaProductos).toBe(30);
    // Ventas viejas sin costo guardado usan el costo actual.
    expect(armarReporte(d, "paola", "2026-10").costoVendido).toBe(6);
  });

  it("trámites para Paola y servicios para Oscar, según lo cobrado al entregar", () => {
    const base = {
      cliente: { nombre: "Ana" },
      fechaIngreso: enOct,
      estado: "entregado",
      notas: [],
    };
    const d = vacio({
      procesos: [
        {
          ...base,
          id: "t1",
          tipo: "tramite",
          responsable: "paola",
          tramiteId: "x",
          tramiteNombre: "NIT",
          cobro: { total: 50 },
          entrega: { fecha: enNov, entregadoPor: "Ana" },
        },
        {
          ...base,
          id: "t2",
          tipo: "tramite",
          responsable: "paola",
          tramiteId: "x",
          tramiteNombre: "NIT",
          cobro: { total: 40 },
          entrega: { fecha: enOct, entregadoPor: "Ana" },
        },
        {
          ...base,
          id: "s1",
          tipo: "servicio",
          responsable: "oscar",
          equipo: "laptop",
          falla: "x",
          accesorios: [],
          cobro: { total: 200 },
          entrega: { fecha: enNov, entregadoPor: "Ana" },
        },
      ] as DatosReporte["procesos"],
    });
    expect(armarReporte(d, "paola", NOV).servicios).toEqual({
      etiqueta: "Trámites",
      cantidad: 1,
      monto: 50,
    });
    expect(armarReporte(d, "oscar", NOV).servicios.monto).toBe(200);
  });

  it("gastos: fijos copiados del mes anterior, imprevistos no, e insumos automáticos a costo", () => {
    const d = vacio({
      gastos: [
        {
          dueno: "paola",
          mes: "2026-10",
          items: [
            { id: "fijo-luz", nombre: "Luz", monto: 300, fijo: true },
            { id: "g1", nombre: "Reparación", monto: 100, fijo: false },
          ],
        },
      ],
      movimientos: [
        {
          id: "m1",
          tipo: "consumo_interno",
          productoId: "lib",
          presentacion: "unidad",
          cantidad: 2,
          fecha: enNov,
          registradoPor: "Carlos",
        },
        {
          id: "m2",
          tipo: "consumo_interno",
          productoId: "tec",
          presentacion: "unidad",
          cantidad: 1,
          fecha: enNov,
          registradoPor: "Carlos",
        },
      ],
      comprobantes: [
        {
          id: "v",
          numero: "000003",
          fecha: enNov,
          atendio: "",
          usuario: "",
          lineas: [linea("lib", 50, 10)],
          total: 500,
        },
      ],
    });
    const r = armarReporte(d, "paola", NOV);
    expect(r.gastos.items).toEqual([
      {
        id: "fijo-luz",
        nombre: "Luz",
        monto: 300,
        fijo: true,
        adelantos: [],
        adelantado: 0,
        pendiente: 300,
      },
    ]);
    expect(r.gastos.insumos).toBe(12);
    expect(r.gastos.total).toBe(312);
    expect(r.gananciaNeta).toBe(500 - 300 - 312);
    // Sin nada anotado nunca: los cuatro fijos en cero.
    expect(gastosDelMes([], "oscar", NOV).map((g) => [g.nombre, g.monto])).toEqual([
      ["Agua", 0],
      ["Luz", 0],
      ["Internet", 0],
      ["Alquiler", 0],
    ]);
  });
});

describe("pendientes: cuentan hasta que se pagan", () => {
  const cargo = (id: string, fecha: string, total: number, productoId?: string): Cargo => ({
    id,
    cuentaId: "c",
    fecha,
    productoId,
    descripcion: id,
    cantidad: 1,
    precioUnitario: total,
    registradoPor: "Carlos",
  });
  const pago = (id: string, fecha: string, monto: number, cargoIds: string[] = []): PagoCuenta => ({
    id,
    cuentaId: "c",
    fecha,
    tipo: cargoIds.length ? "cargos" : "abono",
    monto,
    cargoIds,
    registradoPor: "Ana",
    saldoDespues: 0,
  });

  it("los abonos van a lo más antiguo; un pago anticipado se usa con lo siguiente", () => {
    const cargos = [cargo("a", "2026-11-01T10:00:00Z", 30), cargo("b", "2026-11-05T10:00:00Z", 20)];
    const pagos = [pago("p0", "2026-10-30T10:00:00Z", 10), pago("p1", "2026-11-10T10:00:00Z", 35)];
    expect(cobrosDeCargos(cargos, pagos)).toEqual([
      { cargoId: "a", monto: 10, fecha: "2026-11-01T10:00:00Z", completo: false },
      { cargoId: "a", monto: 20, fecha: "2026-11-10T10:00:00Z", completo: true },
      { cargoId: "b", monto: 15, fecha: "2026-11-10T10:00:00Z", completo: false },
    ]);
  });

  it("Pagar seleccionados va directo a esos cargos", () => {
    const cargos = [cargo("a", "2026-11-01T10:00:00Z", 30), cargo("b", "2026-11-05T10:00:00Z", 20)];
    const r = cobrosDeCargos(cargos, [pago("p", "2026-11-06T10:00:00Z", 20, ["b"])]);
    expect(r).toEqual([{ cargoId: "b", monto: 20, fecha: "2026-11-06T10:00:00Z", completo: true }]);
  });

  it("en el reporte: lo fiado sin pagar no cuenta; lo pagado entra a la línea del producto", () => {
    const d = vacio({
      cargos: [
        cargo("a", "2026-10-20T10:00:00Z", 10, "lib"),
        cargo("b", "2026-11-02T10:00:00Z", 100, "tec"),
        cargo("c", "2026-11-03T10:00:00Z", 8),
      ],
      pagos: [
        pago("p", "2026-11-04T10:00:00Z", 10, ["a"]),
        pago("q", "2026-11-05T10:00:00Z", 8, ["c"]),
      ],
      costosCargo: { a: 4 },
    });
    const p = armarReporte(d, "paola", NOV);
    expect(p.lineas).toEqual([
      { linea: "Librería", monto: 10 },
      { linea: "Productos Varios", monto: 0 },
      { linea: "Otros cobros de pendientes", monto: 8 },
    ]);
    expect(p.costoVendido).toBe(4);
    expect(p.top[0]).toMatchObject({ productoId: "lib", cantidad: 1 });
    // Octubre: se lo llevó, pero no pagó ese mes.
    expect(armarReporte(d, "paola", "2026-10").ventasProductos).toBe(0);
    // El de tecnología sigue sin pagar: Oscar no lo cuenta todavía, pero sí tuvo movimiento.
    const o = armarReporte(d, "oscar", NOV);
    expect(o.ventasProductos).toBe(0);
    expect(o.sinMovimiento).toEqual([]);
  });
});

describe("productos, mermas, devoluciones, reclamos y compras", () => {
  it("top 5 por cantidad y productos sin movimiento", () => {
    const d = vacio({
      comprobantes: [
        {
          id: "v",
          numero: "000004",
          fecha: enNov,
          atendio: "",
          usuario: "",
          lineas: [linea("lib", 4, 10)],
          total: 40,
        },
      ],
    });
    const r = armarReporte(d, "paola", NOV);
    expect(r.top).toEqual([
      { productoId: "lib", codigo: "LIB", nombre: "lib", cantidad: 4, monto: 40 },
    ]);
    expect(r.sinMovimiento.map((p) => p.productoId)).toEqual(["var"]);
  });

  it("mermas a precio de venta; devoluciones con su diferencia; reclamos y compras", () => {
    const d = vacio({
      movimientos: [
        {
          id: "m",
          tipo: "merma",
          productoId: "lib",
          presentacion: "unidad",
          cantidad: 3,
          motivo: "Roto",
          fecha: enNov,
          registradoPor: "Paola",
        },
      ],
      devoluciones: [
        {
          id: "d",
          fecha: enNov,
          atendio: "Ana",
          usuario: "ana",
          fechaCompra: "2026-11-01",
          dias: 14,
          autorizo: { por: "Paola", motivo: "Cliente frecuente" },
          devuelto: [
            { ...linea("lib", 2, 10), estado: "defectuoso" },
            { ...linea("lib", 1, 10), estado: "buen_estado" },
          ],
          saldo: 30,
          llevo: [linea("var", 10, 5)],
          totalLlevo: 50,
          diferencia: 20,
        },
      ] as DatosReporte["devoluciones"],
      reclamos: [
        {
          id: "r1",
          proveedorId: "pr",
          productoId: "lib",
          presentacion: "unidad",
          cantidad: 2,
          costoUnitario: 6,
          fecha: enNov,
          estado: "pendiente",
        },
        {
          id: "r2",
          proveedorId: "pr",
          productoId: "lib",
          presentacion: "unidad",
          cantidad: 1,
          costoUnitario: 6,
          fecha: enOct,
          estado: "reembolsado",
          resolucion: { fecha: enNov, por: "Paola", monto: 6 },
        },
        {
          id: "r3",
          proveedorId: "pr",
          productoId: "lib",
          presentacion: "unidad",
          cantidad: 1,
          costoUnitario: 6,
          fecha: enOct,
          estado: "perdida",
          resolucion: { fecha: enNov, por: "Paola" },
        },
        {
          id: "r4",
          proveedorId: "pr",
          productoId: "lib",
          presentacion: "unidad",
          cantidad: 1,
          costoUnitario: 6,
          fecha: enOct,
          estado: "repuesto",
          resolucion: { fecha: enNov, por: "Paola" },
        },
        {
          id: "r5",
          proveedorId: "pr",
          productoId: "tec",
          presentacion: "unidad",
          cantidad: 1,
          costoUnitario: 70,
          fecha: enNov,
          estado: "pendiente",
        },
      ],
      compras: [
        {
          id: "c",
          proveedorId: "pr",
          fecha: enNov,
          lineas: [
            {
              productoId: "lib",
              presentacion: "unidad",
              cantidad: 10,
              danadas: 0,
              costoUnitario: 6,
              subtotal: 60,
            },
            {
              productoId: "tec",
              presentacion: "unidad",
              cantidad: 1,
              danadas: 0,
              costoUnitario: 70,
              subtotal: 70,
            },
          ],
          total: 130,
          registradoPor: "Paola",
        },
      ],
      proveedores: [{ id: "pr", nombre: "Distribuidora" }] as DatosReporte["proveedores"],
    });
    const r = armarReporte(d, "paola", NOV);
    expect(r.mermas).toMatchObject({ unidades: 3, valor: 30 });
    expect(r.mermas.lista[0]).toMatchObject({ motivo: "Roto", registradoPor: "Paola" });
    expect(r.devoluciones).toEqual({
      cantidad: 1,
      valorDevuelto: 30,
      defectuosos: 2,
      diferenciaPagada: 20,
      fueraDePlazo: 1,
    });
    // Ventas: −30 devuelto en Librería, +50 llevado en Varios.
    expect(r.lineas).toEqual([
      { linea: "Librería", monto: -30 },
      { linea: "Productos Varios", monto: 50 },
    ]);
    expect(r.reclamos).toEqual({
      pendientes: 1,
      valorPendiente: 12,
      repuestos: 1,
      reembolsado: 6,
      perdida: 6,
    });
    expect(r.compras).toEqual({
      total: 60,
      cantidad: 1,
      porProveedor: [{ nombre: "Distribuidora", total: 60 }],
    });
    expect(armarReporte(d, "oscar", NOV).compras.total).toBe(70);
  });
});

describe("reporte y gastos (datos)", () => {
  const ahora = new Date("2026-11-28T18:00:00Z");

  it("solo Paola y Oscar; no hay reporte de meses futuros", async () => {
    await expect(obtenerReporte("empleado", NOV, ahora)).rejects.toBeInstanceOf(SinPermisoError);
    await expect(obtenerReporte("paola", "2026-12", ahora)).rejects.toBeInstanceOf(
      ReglaNegocioError,
    );
    const r = await obtenerReporte("paola", NOV, ahora);
    expect(r.dueno).toBe("paola");
    expect(r.anterior).toHaveProperty("ingresos");
  });

  it("cada venta y cada fiado guardan su costo del día (aparte, el empleado no lo ve)", async () => {
    const p = almacen().productos.find((x) => x.codigo === "LIB-0021")!;
    const { comprobante } = await registrarVenta(
      [{ productoId: p.id, tipo: "venta", presentacion: "unidad", cantidad: 1 }],
      { usuario: "carlos", nombre: "Carlos" },
    );
    expect(almacen().costosVenta[comprobante!.id]).toEqual([p.costo]);
    expect(JSON.stringify(comprobante)).not.toContain("costo");
    const cargo = await agregarCargo(
      almacen().cuentas[0]!.id,
      { tipo: "producto", productoId: p.id, cantidad: 1 },
      "Carlos",
    );
    expect(almacen().costosCargo[cargo.id]).toBe(p.costo);
  });

  it("agregar, editar y quitar gastos; cada quien los suyos", async () => {
    await agregarGasto("paola", { mes: NOV, nombre: "Reparación", monto: 250, fijo: false }, ahora);
    let r = await obtenerReporte("paola", NOV, ahora);
    const g = r.gastos.items.find((i) => i.nombre === "Reparación")!;
    expect(r.gastos.items.map((i) => i.nombre)).toContain("Agua");
    await editarGasto(
      "paola",
      "fijo-alquiler",
      { mes: NOV, nombre: "Alquiler", monto: 1500, fijo: true },
      ahora,
    );
    await quitarGasto("paola", g.id, NOV, ahora);
    r = await obtenerReporte("paola", NOV, ahora);
    expect(r.gastos.items.find((i) => i.id === "fijo-alquiler")?.monto).toBe(1500);
    expect(r.gastos.items.some((i) => i.nombre === "Reparación")).toBe(false);
    // Oscar no tiene los de Paola.
    expect(
      (await obtenerReporte("oscar", NOV, ahora)).gastos.items.every((i) => i.monto === 0),
    ).toBe(true);
    // El mes siguiente se copia el alquiler.
    expect(
      gastosDelMes(almacen().gastos, "paola", "2026-12").find((i) => i.id === "fijo-alquiler")
        ?.monto,
    ).toBe(1500);
    await expect(quitarGasto("paola", "no", NOV, ahora)).rejects.toThrow(/ya no existe/);
    await expect(
      editarGasto("paola", "no", { mes: NOV, nombre: "x", monto: 1, fijo: false }, ahora),
    ).rejects.toThrow(/ya no existe/);
    await expect(
      agregarGasto("paola", { mes: "2027-01", nombre: "x", monto: 1, fijo: false }, ahora),
    ).rejects.toThrow(/todavía no llega/);
    await expect(
      agregarGasto("empleado", { mes: NOV, nombre: "x", monto: 1, fijo: false }),
    ).rejects.toBeInstanceOf(SinPermisoError);
  });

  it("máximo 40 gastos por mes", async () => {
    for (let i = 0; i < 36; i++)
      await agregarGasto("oscar", { mes: NOV, nombre: `G${i}`, monto: 1, fijo: false }, ahora);
    await expect(
      agregarGasto("oscar", { mes: NOV, nombre: "otro", monto: 1, fijo: false }, ahora),
    ).rejects.toThrow(/40/);
  });

  it("valida el gasto", () => {
    expect(gastoSchema.safeParse({ mes: NOV, nombre: "Luz", monto: "320.50" }).success).toBe(true);
    expect(gastoSchema.safeParse({ mes: NOV, nombre: "Luz", monto: -1 }).success).toBe(false);
    expect(gastoSchema.safeParse({ mes: NOV, nombre: "Luz", monto: 1.234 }).success).toBe(false);
    expect(gastoSchema.safeParse({ mes: "2026-13", nombre: "Luz", monto: 1 }).success).toBe(false);
    expect(gastoSchema.safeParse({ mes: NOV, nombre: "L", monto: 1 }).success).toBe(false);
  });
});

describe("ventas por empleado y mejor día", () => {
  const venta = (
    id: string,
    fecha: string,
    usuario: string,
    atendio: string,
    lineas: ReturnType<typeof linea>[],
  ) => ({
    id,
    numero: id,
    fecha,
    atendio,
    usuario,
    lineas,
    total: lineas.reduce((t, l) => t + l.subtotal, 0),
  });

  it("suma lo de cada empleado (solo sus productos) y elige el mejor y el más flojo día", () => {
    const d = vacio({
      comprobantes: [
        venta("v1", "2026-11-03T16:00:00.000Z", "carlos", "Carlos", [linea("lib", 2, 10)]),
        venta("v2", "2026-11-03T18:00:00.000Z", "ana", "Ana", [
          linea("var", 1, 5),
          linea("tec", 1, 100),
        ]),
        venta("v3", "2026-11-10T16:00:00.000Z", "carlos", "Carlos", [linea("lib", 5, 10)]),
        // Solo Tecnología: a Paola no le cuenta.
        venta("v4", "2026-11-12T16:00:00.000Z", "ana", "Ana", [linea("tec", 1, 100)]),
      ],
    });
    const p = armarReporte(d, "paola", NOV);
    expect(p.porEmpleado).toEqual([
      { nombre: "Carlos", total: 70, ventas: 2 },
      { nombre: "Ana", total: 5, ventas: 1 },
    ]);
    expect(p.dias).toEqual({
      mejor: { dia: "2026-11-10", total: 50, ventas: 1 },
      flojo: { dia: "2026-11-03", total: 25, ventas: 2 },
    });
    const o = armarReporte(d, "oscar", NOV);
    expect(o.porEmpleado).toEqual([{ nombre: "Ana", total: 200, ventas: 2 }]);
    expect(armarReporte(vacio(), "paola", NOV)).toMatchObject({ porEmpleado: [], dias: {} });
  });
});
