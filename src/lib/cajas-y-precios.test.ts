import { beforeEach, describe, expect, it } from "vitest";
import {
  abrirPaqueteProducto,
  cambiarPrecioProducto,
  cancelarPrecioProgramado,
  crearProducto,
  obtenerDetalleProveedor,
  obtenerProductosPorProveedor,
  obtenerResumenEmpleado,
  registrarCompra,
  registrarMermaAdmin,
  registrarVenta,
} from "@/lib/datos/mock/api";
import { obtenerDashboard } from "@/lib/datos/mock/api-dashboard";
import { todasLasNotificaciones } from "@/lib/datos/mock/notificaciones";
import { almacen, reiniciarAlmacen } from "./mocks/store";
import { presentacionesPermitidas, validarLinea } from "./reglas/carrito";
import { aplicarCompra } from "./reglas/compras";
import { boletaConVez, resumenDevolucionesHoy } from "./reglas/devoluciones";
import {
  abrirPaquete,
  aVistaEmpleado,
  cajasEnBodega,
  nivelParaPedir,
  nivelProducto,
  unidadesALaVenta,
  vendeCaja,
} from "./reglas/inventario";
import {
  cancelarProgramado,
  consumirLotes,
  enUnidades,
  guardarLoteAnterior,
  programarPrecio,
  recortarLotes,
  unidadesAnteriores,
} from "./reglas/lotes";
import { productosDeProveedor, sugerirPedido } from "./reglas/pedidos";
import { crearDesdeFormulario, describirStock } from "./reglas/productos";
import { productoSchema } from "@/schemas/producto.schema";
import type { Producto } from "@/types/producto";

beforeEach(() => reiniciarAlmacen());

const carlos = { usuario: "carlos", nombre: "Carlos" };
const prod = (id: string) => almacen().productos.find((p) => p.id === id)!;
const RESISTOL = "p-lib-0095";

/** Resistol: caja de 24 que NO se vende; costo de la caja Q 120 (Q 5 la unidad). */
function resistol(paquetes: number, sueltas: number, extra: Partial<Producto> = {}): Producto {
  return {
    id: "r",
    codigo: "LIB-0099",
    codigoBarras: "LIB-0099",
    nombre: "Resistol",
    categoria: "libreria",
    precio: 8,
    costo: 5,
    aplicaConsumoInterno: false,
    fraccionable: { unidadesPorPaquete: 24, vendeCaja: false, precioPaquete: 0, costoPaquete: 120 },
    stock: { tipo: "fraccionable", paquetes, sueltas },
    alerta: { bajo: 7, medio: 20 },
    activo: true,
    ...extra,
  };
}

const formulario = {
  nombre: "Resistol de 4 oz",
  codigo: "LIB-0099",
  categoria: "libreria",
  precio: 8,
  aplicaConsumoInterno: false,
  fraccionable: { unidadesPorPaquete: 24, nombrePaquete: "Caja", costoPaquete: 120 },
  stockInicial: 3,
  sueltasIniciales: 48,
};

describe("¿También vendes la caja completa?", () => {
  it("No: sin precio por caja, el costo por unidad sale de la caja y lo suelto puede ser de varias cajas", () => {
    const datos = productoSchema.parse({
      ...formulario,
      fraccionable: { ...formulario.fraccionable, vendeCaja: false },
    });
    const p = crearDesdeFormulario("x", datos);
    expect(p.fraccionable).toMatchObject({ vendeCaja: false, precioPaquete: 0 });
    expect(p.costo).toBe(5);
    expect(p.stock).toEqual({ tipo: "fraccionable", paquetes: 3, sueltas: 48 });
    expect(describirStock(p)).toBe("48 unidades a la venta · 3 cajas en bodega");
  });

  it("Sí: pide el precio por caja (como los lápices)", () => {
    const r = productoSchema.safeParse(formulario);
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => i.message)).toContain(
      "El precio por paquete debe ser mayor a 0",
    );
    const ok = productoSchema.parse({
      ...formulario,
      fraccionable: { ...formulario.fraccionable, precioPaquete: 150 },
      sueltasIniciales: 5,
    });
    expect(crearDesdeFormulario("x", ok).fraccionable).toMatchObject({
      vendeCaja: true,
      precioPaquete: 150,
    });
  });

  it("si la caja no se vende, no hay mayoreo ni código de la caja", () => {
    const datos = productoSchema.parse({
      ...formulario,
      fraccionable: {
        ...formulario.fraccionable,
        vendeCaja: false,
        precioPaquete: 150,
        mayoreoPaquete: { desde: 3, precio: 140 },
        codigoBarrasPaquete: "LIB-0099-P",
      },
    });
    const f = crearDesdeFormulario("x", datos).fraccionable!;
    expect(f.mayoreoPaquete).toBeUndefined();
    expect(f.codigoBarrasPaquete).toBeUndefined();
    expect(f.precioPaquete).toBe(0);
  });

  it("el Empleado solo lo vende por unidad", () => {
    const p = resistol(3, 30);
    expect(vendeCaja(p)).toBe(false);
    expect(presentacionesPermitidas(aVistaEmpleado(p))).toEqual(["unidad"]);
    expect(
      validarLinea(
        { productoId: "r", tipo: "venta", presentacion: "paquete", cantidad: 1 },
        aVistaEmpleado(p),
      ),
    ).toBe("Este producto no se vende por paquete");
  });

  it("el servidor tampoco deja vender la caja", async () => {
    await expect(
      registrarVenta(
        [{ productoId: RESISTOL, tipo: "venta", presentacion: "paquete", cantidad: 1 }],
        carlos,
      ),
    ).rejects.toThrow("no se vende por paquete");
  });
});

describe("cajas en bodega y semáforo", () => {
  it("el semáforo cuenta lo que hay a la venta; para pedir cuenta también la bodega", () => {
    const p = resistol(3, 7);
    expect(unidadesALaVenta(p)).toBe(7);
    expect(cajasEnBodega(p)).toBe(3);
    expect(nivelProducto(p)).toBe("critico");
    expect(nivelParaPedir(p)).toBe("ok");
    // Sin cajas en bodega sí hay que pedir.
    expect(nivelParaPedir(resistol(0, 7))).toBe("critico");
    // Los productos que sí venden la caja siguen contando todo.
    const lapiz = resistol(3, 7, {
      fraccionable: { unidadesPorPaquete: 12, precioPaquete: 22, vendeCaja: true },
    });
    expect(unidadesALaVenta(lapiz)).toBe(43);
    expect(cajasEnBodega(lapiz)).toBe(0);
  });

  it("no se sugiere pedirlo mientras haya cajas en bodega", () => {
    const prov = { id: "prov-1", surte: ["libreria" as const] };
    const con = resistol(3, 5, { proveedorId: "prov-1" });
    const sin = resistol(0, 5, { proveedorId: "prov-1" });
    expect(sugerirPedido([con], prov, ["libreria"])).toEqual([]);
    expect(sugerirPedido([sin], prov, ["libreria"])[0]).toMatchObject({
      presentacion: "paquete",
      nivel: "critico",
    });
  });

  it("abrir varias cajas a la vez, sin pasarse de las que hay", () => {
    const s = { tipo: "fraccionable" as const, paquetes: 3, sueltas: 4 };
    expect(abrirPaquete(s, 24, 2)).toEqual({ tipo: "fraccionable", paquetes: 1, sueltas: 52 });
    expect(() => abrirPaquete(s, 24, 4)).toThrow("Solo quedan 3 cerrados para abrir");
    expect(() => abrirPaquete(s, 24, 0)).toThrow("entero mayor a 0");
  });

  it("cualquiera abre cajas y queda en el historial con cuántas", async () => {
    const r = await abrirPaqueteProducto(RESISTOL, "Paola", 2);
    expect(r.disponibilidad.nivel).toBe("ok");
    expect(prod(RESISTOL).stock).toEqual({ tipo: "fraccionable", paquetes: 1, sueltas: 78 });
    expect(almacen().conversiones.at(-1)).toMatchObject({ cantidad: 2, registradoPor: "Paola" });
    await expect(abrirPaqueteProducto(RESISTOL, "Carlos", 5)).rejects.toThrow("Solo queda 1");
  });

  it("avisa abrir cajas y, cuando ya no hay, pedir al proveedor (una vez)", async () => {
    const p = prod(RESISTOL);
    p.stock = { tipo: "fraccionable", paquetes: 2, sueltas: 5 };
    const abrir = todasLasNotificaciones("paola", "paola").filter((n) => n.tipo === "caja");
    expect(abrir).toHaveLength(1);
    expect(abrir[0]).toMatchObject({
      titulo: "Abre cajas de Resistol 4 oz",
      detalle: "Quedan 5 a la venta y hay 2 en bodega",
    });
    // El Empleado también, pero sin cantidades.
    const emp = todasLasNotificaciones("empleado", "carlos").filter((n) => n.tipo === "caja");
    expect(emp[0]?.detalle).toBe("Se está acabando lo del estante y hay más en bodega");
    // Oscar no lo ve (no es de Tecnología).
    expect(todasLasNotificaciones("oscar", "oscar").some((n) => n.tipo === "caja")).toBe(false);

    p.stock = { tipo: "fraccionable", paquetes: 0, sueltas: 15 };
    const pedir = todasLasNotificaciones("paola", "paola").filter((n) => n.tipo === "caja");
    expect(pedir.map((n) => n.titulo)).toEqual(["Ya no hay cajas de Resistol 4 oz en bodega"]);
    expect(pedir[0]?.href).toBe("/paola/pedidos");
  });

  it("Stock bajo del Dashboard dice si hay que abrir o pedir", async () => {
    prod(RESISTOL).stock = { tipo: "fraccionable", paquetes: 2, sueltas: 5 };
    const d = await obtenerDashboard("paola");
    expect(d.stockBajo.find((x) => x.productoId === RESISTOL)).toMatchObject({
      unidades: 5,
      bodega: { cajas: 2, nombre: "cajas" },
    });
  });

  it("al comprar cajas que no se venden, el aviso de costo es por unidad", () => {
    const r = aplicarCompra(resistol(0, 10), {
      presentacion: "paquete",
      cantidad: 2,
      costoUnitario: 132,
    });
    expect(r.producto.costo).toBe(5.5);
    expect(r.aviso).toMatchObject({
      presentacion: "unidad",
      antes: 5,
      ahora: 5.5,
      precio: 8,
      anteriores: 10,
    });
  });
});

describe("lotes: lo primero que entra es lo primero que sale", () => {
  it("una compra más cara deja lo anterior como lote viejo", () => {
    const p = guardarLoteAnterior(resistol(0, 15), 5.5);
    expect(p.lotes).toEqual([{ unidades: 15, costo: 5 }]);
    // Mismo costo: no hace falta separar.
    expect(guardarLoteAnterior(resistol(0, 15), 5).lotes).toBeUndefined();
    expect(enUnidades(p, "paquete", 2)).toBe(48);
  });

  it("al vender se toma primero lo viejo y el costo sale mezclado", () => {
    const p = { ...resistol(1, 15), costo: 5.5, lotes: [{ unidades: 15, costo: 5 }] };
    const a = consumirLotes(p, 10);
    expect(a.costoUnitario).toBe(5);
    expect(unidadesAnteriores(a.producto)).toBe(5);
    const b = consumirLotes(a.producto, 10);
    // 5 a Q 5 + 5 a Q 5.50 = Q 52.50 / 10
    expect(b.costoUnitario).toBe(5.25);
    expect(b.producto.lotes).toBeUndefined();
    expect(consumirLotes(b.producto, 1).costoUnitario).toBe(5.5);
  });

  it("los lotes nunca pasan del stock", () => {
    const p = {
      ...resistol(0, 4),
      lotes: [
        { unidades: 3, costo: 4 },
        { unidades: 5, costo: 5 },
      ],
    };
    expect(recortarLotes(p).lotes).toEqual([{ unidades: 4, costo: 5 }]);
    expect(recortarLotes(resistol(0, 4))).toEqual(resistol(0, 4));
  });

  it("el precio programado entra solo cuando se acaban las anteriores", () => {
    const p = { ...resistol(0, 20), costo: 5.5, lotes: [{ unidades: 15, costo: 5 }] };
    const r = programarPrecio(p, "unidad", 9, "2026-11-30T10:00:00Z", "Paola");
    expect(r.aplicado).toBe(false);
    expect(r.producto.precioProgramado).toMatchObject({ precio: 9, por: "Paola" });
    expect(consumirLotes(r.producto, 14)).toMatchObject({ precioAplicado: false });
    const fin = consumirLotes(r.producto, 15);
    expect(fin.precioAplicado).toBe(true);
    expect(fin.producto.precio).toBe(9);
    expect(fin.producto.precioProgramado).toBeUndefined();
    // Sin anteriores entra de una vez; también el de la caja.
    const caja = programarPrecio(
      resistol(0, 5, { fraccionable: { unidadesPorPaquete: 12, precioPaquete: 22 } }),
      "paquete",
      25,
      "x",
      "Paola",
    );
    expect(caja.aplicado).toBe(true);
    expect(caja.producto.fraccionable?.precioPaquete).toBe(25);
    expect(cancelarProgramado(r.producto).precioProgramado).toBeUndefined();
  });

  it("compra más cara → programar → vender: entra el precio, avisa y la ganancia usa el costo real", async () => {
    const hoja = prod("p-lib-0021"); // Hojas carta: 18 a Q 33, se vende a Q 42.
    const ahora = new Date();
    const fecha = new Date(ahora.getTime() - 6 * 3600_000).toISOString().slice(0, 10);
    const r = await registrarCompra(
      "paola",
      {
        proveedorId: "prov-1",
        fecha,
        lineas: [
          {
            productoId: hoja.id,
            presentacion: "unidad",
            cantidad: 10,
            danadas: 0,
            costoUnitario: 36,
          },
        ],
      },
      "Paola",
    );
    expect(r.avisos[0]).toMatchObject({ antes: 33, ahora: 36, anteriores: 18 });
    const prog = await cambiarPrecioProducto(
      "paola",
      hoja.id,
      { presentacion: "unidad", precio: 45, cuando: "al_acabarse" },
      "Paola",
    );
    expect(prog.programado).toBe(true);
    expect(hoja.precio).toBe(42);

    const v = await registrarVenta(
      [{ productoId: hoja.id, tipo: "venta", presentacion: "unidad", cantidad: 18 }],
      carlos,
    );
    expect(almacen().costosVenta[v.comprobante!.id]).toEqual([33]);
    expect(hoja.precio).toBe(45);
    expect(hoja.precioProgramado).toBeUndefined();
    const aviso = todasLasNotificaciones("paola", "paola").find((n) => n.tipo === "precio");
    expect(aviso?.titulo).toBe("Entró el precio nuevo de Hojas carta 75g (resma)");

    // Ahora sí al costo nuevo.
    const v2 = await registrarVenta(
      [{ productoId: hoja.id, tipo: "venta", presentacion: "unidad", cantidad: 1 }],
      carlos,
    );
    expect(almacen().costosVenta[v2.comprobante!.id]).toEqual([36]);
  });

  it("cambiar ahora, quitar el programado y mermas que también salen de lo viejo", async () => {
    const hoja = prod("p-lib-0021");
    hoja.lotes = [{ unidades: 5, costo: 30 }];
    hoja.costo = 33;
    expect(
      (await cambiarPrecioProducto("paola", hoja.id, { presentacion: "unidad", precio: 43 }))
        .programado,
    ).toBe(false);
    expect(hoja.precio).toBe(43);
    await cambiarPrecioProducto("paola", hoja.id, {
      presentacion: "unidad",
      precio: 44,
      cuando: "al_acabarse",
    });
    await cancelarPrecioProgramado("paola", hoja.id);
    expect(hoja.precioProgramado).toBeUndefined();
    await registrarMermaAdmin(
      "paola",
      { productoId: hoja.id, presentacion: "unidad", cantidad: 5, motivo: "Humedad" },
      "Paola",
    );
    expect(hoja.lotes).toBeUndefined();
    await expect(
      cambiarPrecioProducto("paola", RESISTOL, {
        presentacion: "paquete",
        precio: 150,
        cuando: "al_acabarse",
      }),
    ).rejects.toThrow("no se vende por caja");
    await expect(
      cambiarPrecioProducto("oscar", hoja.id, { presentacion: "unidad", precio: 50 }),
    ).rejects.toThrow();
  });
});

describe("productos que le compro a cada proveedor", () => {
  const p = (id: string, extra: Partial<Producto> = {}) => resistol(0, 30, { id, ...extra });

  it("último costo de ese proveedor, lo que cobran otros y los que solo tiene asignados", () => {
    const lista = productosDeProveedor(
      "A",
      [
        p("r1", { nombre: "Resistol" }),
        p("r2", { nombre: "Borrador", proveedorId: "A", fraccionable: undefined, costo: 1 }),
        p("r3", { nombre: "De otro" }),
        p("r4", { nombre: "Tecnología", categoria: "tecnologia", proveedorId: "A" }),
      ],
      [
        {
          proveedorId: "A",
          fecha: "2026-10-01T10:00:00Z",
          lineas: [
            {
              productoId: "r1",
              presentacion: "paquete",
              costoUnitario: 118,
            },
          ],
        },
        {
          proveedorId: "A",
          fecha: "2026-11-10T10:00:00Z",
          lineas: [
            {
              productoId: "r1",
              presentacion: "paquete",
              costoUnitario: 120,
            },
          ],
        },
        {
          proveedorId: "B",
          fecha: "2026-11-01T10:00:00Z",
          lineas: [
            {
              productoId: "r1",
              presentacion: "paquete",
              costoUnitario: 115,
            },
            { productoId: "r3", presentacion: "unidad", costoUnitario: 1 },
          ],
        },
      ],
      [
        { id: "A", nombre: "Platino" },
        { id: "B", nombre: "Progreso" },
      ],
      ["libreria"],
    );
    expect(lista.map((x) => x.nombre)).toEqual(["Borrador", "Resistol"]);
    expect(lista[1]).toMatchObject({
      presentacion: "paquete",
      costo: 120,
      fecha: "2026-11-10T10:00:00Z",
      otros: [{ proveedor: "Progreso", costo: 115 }],
    });
    // Nunca se le compró: el costo guardado, sin fecha.
    expect(lista[0]).toMatchObject({ presentacion: "unidad", costo: 1 });
    expect(lista[0]?.fecha).toBeUndefined();
  });

  it("Nuevo pedido y el detalle del proveedor lo traen", async () => {
    const todos = await obtenerProductosPorProveedor("paola");
    expect(todos["prov-1"]?.some((x) => x.productoId === RESISTOL)).toBe(true);
    const d = await obtenerDetalleProveedor("paola", "prov-1");
    expect(d?.productos.length).toBe(todos["prov-1"]?.length);
    await expect(obtenerProductosPorProveedor("empleado")).rejects.toThrow();
  });
});

describe("devoluciones de hoy y boleta usada", () => {
  it("cuenta solo las de hoy en hora de Guatemala", () => {
    const ahora = new Date("2026-11-30T20:00:00Z");
    expect(
      resumenDevolucionesHoy(
        [
          { fecha: "2026-11-30T15:00:00Z", saldo: 10 },
          { fecha: "2026-11-30T16:00:00Z", saldo: 5.5 },
          { fecha: "2026-11-29T15:00:00Z", saldo: 99 },
        ],
        ahora,
      ),
    ).toEqual({ cantidad: 2, valor: 15.5 });
  });

  it("número de la boleta con la vez", () => {
    expect(boletaConVez({ numeroCompra: "000019" })).toBe("000019");
    expect(boletaConVez({ numeroCompra: "000019", vez: 2 })).toBe("000019 (2.ª devolución)");
    expect(boletaConVez({})).toBe("");
  });

  it("el resumen del Empleado trae las devoluciones de hoy", async () => {
    const r = await obtenerResumenEmpleado("carlos");
    expect(r.devolucionesHoy).toEqual({ cantidad: 0, valor: 0 });
  });
});

describe("producto nuevo con caja que no se vende", () => {
  it("se crea por la ruta de datos igual que los demás", async () => {
    const datos = productoSchema.parse({
      ...formulario,
      codigo: "LIB-0098",
      nombre: "Silicón líquido",
      fraccionable: { ...formulario.fraccionable, vendeCaja: false },
    });
    const p = await crearProducto("paola", datos, undefined, true);
    expect(p.fraccionable?.vendeCaja).toBe(false);
    expect(aVistaEmpleado(p).fraccionable?.vendeCaja).toBe(false);
  });
});
