import { beforeEach, describe, expect, it } from "vitest";
import {
  crearTramitePaola,
  cuadrarCaja,
  obtenerDiaCaja,
  obtenerMesCaja,
  quitarTramitePaola,
} from "@/lib/datos/mock/api-caja";
import { marcarEntregado, obtenerProcesos } from "@/lib/datos/mock/api";
import {
  agregarAdelanto,
  editarGasto,
  obtenerReporte,
  quitarAdelanto,
} from "@/lib/datos/mock/api-reportes";
import { avisoCuadreMensual } from "@/lib/datos/mock/notificaciones";
import { SinPermisoError } from "@/lib/errores";
import { almacen, reiniciarAlmacen } from "./mocks/store";
import { centavos } from "./reglas/dinero";
import {
  armarDia,
  armarMes,
  esperadoEnCaja,
  estadoCuadre,
  fondoSugerido,
  type DatosCaja,
} from "./reglas/caja";
import { adelantoSchema, cuadreSchema, tramitePaolaSchema } from "@/schemas/caja.schema";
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
    procesos: [],
    pagos: [],
    salidas: [],
    cuadres: {},
    ...extra,
  };
}

describe("cuadre de caja (reglas)", () => {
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
      procesos: [
        // Trámite entregado: cuenta todo lo cobrado, aunque haya dejado anticipo al recibirlo.
        {
          tipo: "tramite",
          tramiteId: "t2",
          pagoEntrada: { estado: "anticipo", anticipo: 20 },
          entrega: { fecha: enDia(DIA), entregadoPor: "Ana" },
          cobro: { total: 70 },
        },
        {
          tipo: "tramite",
          tramiteId: "t1",
          entrega: { fecha: enDia(DIA), entregadoPor: "Carlos" },
          cobro: { total: 50 },
        },
        // Trámite listo pero sin entregar: todavía no cuenta.
        { tipo: "tramite", tramiteId: "t3", pagoEntrada: { estado: "cancelado" } },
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
      tramites: 70 + 50,
      servicios: 150,
      abonos: 40,
      devoluciones: 5,
      total: 455,
      transferencias: 0,
      cantidades: {
        ventasPaola: 2,
        ventasOscar: 1,
        tramites: 2,
        servicios: 1,
        abonos: 1,
        devoluciones: 1,
      },
    });
    const ana = r.porEmpleado.find((e) => e.nombre === "Ana")!;
    const carlos = r.porEmpleado.find((e) => e.nombre === "Carlos")!;
    expect(ana.total).toBe(30 + 100 + 5 + 70 + 150);
    expect(carlos).toMatchObject({ ventas: 10, tramites: 50, abonos: 40, total: 100 });
    expect(r.porEmpleado[0]!.nombre).toBe("Ana");
    expect(r.cuadre).toBeUndefined();
  });

  it("lo esperado: con lo que abrió + sistema − salidas − transferencias", () => {
    const d = datos({
      comprobantes: [venta(enDia(DIA), "Ana", [["lib", 200]])],
      salidas: [{ dia: DIA, concepto: "Adelanto: Luz", monto: 50, registradoPor: "Paola" }],
    });
    const r = armarDia(d, DIA);
    expect(r.totalSalidas).toBe(50);
    expect(esperadoEnCaja(100, r, 20)).toBe(100 + 200 - 50 - 20);
  });

  it("saldo a favor, faltante o cuadre exacto", () => {
    expect(estadoCuadre(0)).toMatchObject({ tipo: "exacto", titulo: "Cuadre exacto" });
    expect(estadoCuadre(384)).toMatchObject({ tipo: "favor", titulo: "Saldo a favor Q 384.00" });
    expect(estadoCuadre(-16)).toMatchObject({ tipo: "faltante", titulo: "Faltante Q 16.00" });
  });

  it("la apertura de hoy es la que se dijo en el último cierre anterior", () => {
    const c = (fondo: number, aperturaManana?: number) => ({
      fondo,
      contado: 500,
      transferencias: 0,
      ...(aperturaManana !== undefined && { aperturaManana }),
      esperado: 0,
      diferencia: 0,
      por: "P",
      fecha: "",
    });
    expect(fondoSugerido({}, DIA)).toBe(0);
    expect(
      fondoSugerido(
        { "2026-11-18": c(100), "2026-11-19": c(150, 250), [DIA]: c(9), "2026-11-25": c(9) },
        DIA,
      ),
    ).toBe(250);
    expect(fondoSugerido({ "2026-11-19": c(150) }, DIA)).toBe(150);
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
      salidas: [{ dia: "2026-11-04", concepto: "Adelanto: Luz", monto: 5, registradoPor: "P" }],
      cuadres: { "2026-11-02": c(3), "2026-11-03": c(-2) },
    });
    const m = armarMes(d, "2026-11", "2026-11-20");
    expect(m.dias.map((x) => x.dia)).toEqual(["2026-11-02", "2026-11-03", "2026-11-04"]);
    expect(m.diasSinCuadre).toBe(1);
    expect(m.totales.fueraDelSistema).toBe(3);
    expect(m.totales.faltantes).toBe(2);
    expect(m.totales.total).toBe(10 + 20 + 3 - 2 - 5);
    expect(m.totales.ventasOscar).toBe(20);
  });

  it("valida lo que escribe Paola", () => {
    expect(cuadreSchema.safeParse({ fondo: 100, contado: 50, aperturaManana: 60 }).success).toBe(
      false,
    );
    expect(cuadreSchema.parse({ fondo: 100, contado: 50, aperturaManana: "" }).aperturaManana).toBe(
      undefined,
    );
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

  it("guardar el cuadre con su diferencia y la apertura de mañana", async () => {
    let d = await obtenerDiaCaja("paola", DIA, ahora);
    const esperado = esperadoEnCaja(100, d, 0);
    d = await cuadrarCaja(
      "paola",
      "Paola",
      DIA,
      { fondo: 100, contado: esperado - 10, transferencias: 0, nota: "Faltó cambio" },
      ahora,
    );
    expect(d.cuadre).toMatchObject({ diferencia: -10, por: "Paola", nota: "Faltó cambio" });
    // Corregir el cuadre lo reemplaza: Q 25 de impresiones quedan como saldo a favor.
    d = await cuadrarCaja(
      "paola",
      "Paola",
      DIA,
      { fondo: 100, contado: esperado + 25, transferencias: 0, aperturaManana: 80 },
      ahora,
    );
    expect(d.cuadre).toMatchObject({ diferencia: 25, aperturaManana: 80 });
    expect(d.cuadre?.nota).toBeUndefined();
    await expect(
      cuadrarCaja(
        "paola",
        "Paola",
        DIA,
        { fondo: 0, contado: 10, transferencias: 0, aperturaManana: 11 },
        ahora,
      ),
    ).rejects.toThrow(/más de lo que hay en caja/);
    const mes = await obtenerMesCaja("paola", "2026-11", ahora);
    expect(mes.dias.find((x) => x.dia === DIA)?.cuadrado).toBe(true);
    expect(mes.totales.fueraDelSistema).toBe(25);
    expect(
      (await obtenerDiaCaja("paola", "2026-11-21", new Date(enDia("2026-11-21")))).fondoSugerido,
    ).toBe(80);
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

  it("el reporte muestra lo cobrado de Pendientes y lo que sobró en los cuadres (solo a Paola)", async () => {
    almacen().pagos.push({
      id: "p1",
      cuentaId: "c1",
      fecha: enDia(DIA),
      monto: 50,
      registradoPor: "Ana",
    } as unknown as PagoCuenta);
    const d = await obtenerDiaCaja("paola", DIA, ahora);
    await cuadrarCaja(
      "paola",
      "Paola",
      DIA,
      { fondo: 0, contado: esperadoEnCaja(0, d, 0) + 12, transferencias: 0 },
      ahora,
    );
    const r = await obtenerReporte("paola", "2026-11", ahora);
    expect(r.cobradoPendientes).toBeGreaterThanOrEqual(0);
    expect(r.externos?.total).toBe(12);
    expect((await obtenerReporte("oscar", "2026-11", ahora)).externos).toBeUndefined();
  });
});

describe("trámites que Paola hace por su cuenta", () => {
  const ahora = new Date(enDia(DIA, "22:00"));

  it("en el cierre: cuentan en la caja y lo de transferencia no se espera en efectivo", async () => {
    await crearTramitePaola(
      "paola",
      "Paola",
      { nombre: "Constancia de RTU", monto: 50, modo: "entregado", medio: "caja" },
      ahora,
    );
    await crearTramitePaola(
      "paola",
      "Paola",
      {
        cliente: { nombre: "Rosa Pérez" },
        nombre: "Declaración mensual",
        monto: 30,
        modo: "entregado",
        medio: "transferencia",
        dia: DIA,
      },
      ahora,
    );
    const d = await obtenerDiaCaja("paola", DIA, ahora);
    expect(d.dePaola.map((x) => [x.cliente, x.medio])).toEqual([
      ["Sin nombre", "caja"],
      ["Rosa Pérez", "transferencia"],
    ]);
    expect(d.sistema.transferencias).toBe(30);
    expect(d.sistema.cantidades.tramites).toBeGreaterThanOrEqual(2);
    // Lo pagado por transferencia no está en la caja.
    expect(esperadoEnCaja(0, d, 0)).toBe(centavos(d.sistema.total - 30 - d.totalSalidas));
    // Quitar el que se anotó por error.
    await quitarTramitePaola("paola", "Paola", d.dePaola[0]!.id);
    expect((await obtenerDiaCaja("paola", DIA, ahora)).dePaola).toHaveLength(1);
  });

  it("para el mostrador: queda Listo con lo que falta cobrar y cuenta al entregarse", async () => {
    const p = await crearTramitePaola(
      "paola",
      "Paola",
      {
        nombre: "Inscripción RTU",
        monto: 100,
        modo: "mostrador",
        anticipo: 20,
        medioAnticipo: "transferencia",
      },
      ahora,
    );
    expect(p).toMatchObject({ estado: "listo", cobro: { total: 100, anticipo: 20 } });
    expect((await obtenerProcesos("empleado")).some((x) => x.id === p.id)).toBe(true);
    await expect(quitarTramitePaola("paola", "Paola", p.id)).rejects.toThrow(/ya entregados/);
    await marcarEntregado(p.id, "Carlos", new Date(ahora.getTime() + 60_000));
    const d = await obtenerDiaCaja("paola", DIA, ahora);
    expect(d.sistema.transferencias).toBe(20);
    expect(d.dePaola).toEqual([]);
  });

  it("pagará después: lo que falta va a Pendientes y cuenta cuando lo paga", async () => {
    const p = await crearTramitePaola(
      "paola",
      "Paola",
      {
        cliente: { nombre: "Juan Pérez" },
        nombre: "Actualización de NIT",
        monto: 100,
        modo: "mostrador",
        anticipo: 30,
        medioAnticipo: "caja",
        pagaraDespues: true,
      },
      ahora,
    );
    expect(p.notas[0]?.texto).toMatch(/pagará después/);
    const antes = (await obtenerDiaCaja("paola", DIA, ahora)).sistema.tramites;
    await expect(
      marcarEntregado(p.id, "Carlos", ahora, {
        pagaraDespues: true,
        pagaAhora: 70,
        nuevaCuenta: "Juan Pérez",
      }),
    ).rejects.toThrow(/Pagó todo/);
    await marcarEntregado(p.id, "Carlos", new Date(ahora.getTime() + 60_000), {
      pagaraDespues: true,
      pagaAhora: 20,
      nuevaCuenta: "juan perez",
    });
    const a = almacen();
    const cargo = a.cargos.find((c) => c.procesoId === p.id)!;
    expect(cargo).toMatchObject({
      descripcion: "Trámite: Actualización de NIT",
      precioUnitario: 50,
    });
    expect(a.cuentas.filter((c) => c.nombre.toLowerCase().includes("juan p"))).toHaveLength(1);
    // La caja cuenta lo que entró al entregar (30 que dejó + 20 de hoy).
    const d = await obtenerDiaCaja("paola", DIA, ahora);
    expect(d.sistema.tramites).toBe(centavos(antes + 50));
    const r = await obtenerReporte("paola", "2026-11", ahora);
    const tramitesAntes = r.servicios.monto;
    // Paga lo que falta: el reporte lo suma a trámites, una sola vez.
    a.pagos.push({
      id: "PG-1",
      cuentaId: cargo.cuentaId,
      fecha: enDia(DIA, "23:00"),
      monto: 50,
      tipo: "abono",
      registradoPor: "Carlos",
    } as unknown as PagoCuenta);
    expect((await obtenerReporte("paola", "2026-11", ahora)).servicios.monto).toBe(
      centavos(tramitesAntes + 50),
    );
  });

  it("solo Paola, nunca un día futuro y valida lo que escribe", async () => {
    const datos = { nombre: "RTU", monto: 5, modo: "entregado" as const, medio: "caja" as const };
    await expect(crearTramitePaola("oscar", "Oscar", datos, ahora)).rejects.toBeInstanceOf(
      SinPermisoError,
    );
    await expect(
      crearTramitePaola("paola", "Paola", { ...datos, dia: "2026-11-21" }, ahora),
    ).rejects.toThrow(/todavía no llega/);
    const errores = (v: unknown) =>
      tramitePaolaSchema.safeParse(v).error?.issues.map((i) => i.message) ?? [];
    expect(errores({ monto: 5, modo: "entregado", medio: "caja" })).toContain(
      "Escribe qué trámite fue",
    );
    expect(errores({ nombre: "RTU", monto: 5, modo: "entregado" })).toContain(
      "Elige si pagó en el local o por transferencia",
    );
    expect(
      errores({ nombre: "RTU", monto: 5, modo: "mostrador", anticipo: 6, medioAnticipo: "caja" }),
    ).toContain("Lo que ya pagó no puede ser más que el total");
    expect(errores({ nombre: "RTU", monto: 5, modo: "mostrador", anticipo: 2 })).toContain(
      "Elige cómo pagó lo que ya dejó",
    );
    expect(errores({ nombre: "RTU", monto: 5, modo: "mostrador", anticipo: "" })).toEqual([]);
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
