import { beforeEach, describe, expect, it } from "vitest";
import { abrirPaqueteProducto, obtenerProductosAdmin, registrarVenta } from "@/lib/datos/mock/api";
import { formatoNumeroComprobante } from "./comprobante";
import { almacen, reiniciarAlmacen } from "./mocks/store";
import { ReglaNegocioError } from "@/lib/errores";

const id = (codigo: string) => almacen().productos.find((p) => p.codigo === codigo)!.id;
const stock = (codigo: string) => almacen().productos.find((p) => p.codigo === codigo)!.stock;

beforeEach(() => reiniciarAlmacen());

describe("registrarVenta", () => {
  it("calcula precios en el servidor, descuenta stock y genera comprobante", async () => {
    const r = await registrarVenta(
      [{ productoId: id("LIB-0034"), tipo: "venta", presentacion: "unidad", cantidad: 8 }],
      { usuario: "carlos", nombre: "Carlos" },
    );
    expect(r.comprobante?.total).toBe(16);
    expect(r.comprobante?.atendio).toBe("Carlos");
    expect(r.comprobante?.usuario).toBe("carlos");
    expect(stock("LIB-0034")).toMatchObject({ sueltas: 0, paquetes: 3 });
    expect(JSON.stringify(r)).not.toMatch(/costo/i);
  });

  it("consumo interno y merma: descuentan stock, no generan comprobante y quedan registrados", async () => {
    const r = await registrarVenta(
      [
        {
          productoId: id("LIB-0021"),
          tipo: "consumo_interno",
          presentacion: "unidad",
          cantidad: 1,
        },
        {
          productoId: id("TEC-0012"),
          tipo: "merma",
          presentacion: "unidad",
          cantidad: 1,
          motivo: "roto",
        },
      ],
      { usuario: "ana", nombre: "Ana" },
    );
    expect(r.comprobante).toBeNull();
    expect([r.consumos, r.mermas]).toEqual([1, 1]);
    expect(
      almacen()
        .movimientos.slice(-2)
        .map((m) => m.tipo),
    ).toEqual(["consumo_interno", "merma"]);
    expect(stock("LIB-0021")).toMatchObject({ disponible: 17 });
  });

  it("todo o nada: si una línea no tiene stock, no se descuenta ninguna", async () => {
    await expect(
      registrarVenta(
        [
          { productoId: id("TEC-0012"), tipo: "venta", presentacion: "unidad", cantidad: 1 },
          { productoId: id("LIB-0070"), tipo: "venta", presentacion: "unidad", cantidad: 1 }, // agotado
        ],
        { usuario: "carlos", nombre: "Carlos" },
      ),
    ).rejects.toThrow(ReglaNegocioError);
    expect(stock("TEC-0012")).toMatchObject({ disponible: 14 });
    // Solo están las ventas de prueba: no se agregó ningún comprobante.
    expect(almacen().comprobantes.every((c) => c.id.startsWith("V-demo"))).toBe(true);
  });

  it("dos líneas del mismo producto suman contra el mismo stock", async () => {
    // Cable HDMI tiene 4: 3 venta + 2 merma = 5 → no alcanza
    await expect(
      registrarVenta(
        [
          { productoId: id("TEC-0015"), tipo: "venta", presentacion: "unidad", cantidad: 3 },
          {
            productoId: id("TEC-0015"),
            tipo: "merma",
            presentacion: "unidad",
            cantidad: 2,
            motivo: "x",
          },
        ],
        { usuario: "carlos", nombre: "Carlos" },
      ),
    ).rejects.toThrow(/stock/);
  });

  it("aplica las reglas aunque el navegador mande algo indebido", async () => {
    await expect(
      registrarVenta(
        [
          {
            productoId: id("VAR-0003"),
            tipo: "consumo_interno",
            presentacion: "unidad",
            cantidad: 1,
          },
        ],
        { usuario: "x", nombre: "X" },
      ),
    ).rejects.toThrow(/consumo interno/);
    await expect(
      registrarVenta(
        [{ productoId: id("TEC-0012"), tipo: "merma", presentacion: "unidad", cantidad: 1 }],
        { usuario: "x", nombre: "X" },
      ),
    ).rejects.toThrow(/motivo/);
    await expect(
      registrarVenta(
        [{ productoId: "no-existe", tipo: "venta", presentacion: "unidad", cantidad: 1 }],
        { usuario: "x", nombre: "X" },
      ),
    ).rejects.toThrow();
    await expect(registrarVenta([], { usuario: "x", nombre: "X" })).rejects.toThrow(/vacío/);
  });

  it("el admin ve el stock actualizado después de la venta", async () => {
    await registrarVenta(
      [{ productoId: id("LIB-0050"), tipo: "venta", presentacion: "unidad", cantidad: 10 }],
      { usuario: "carlos", nombre: "Carlos" },
    );
    const lib = await obtenerProductosAdmin("paola", "libreria");
    expect(lib.find((p) => p.codigo === "LIB-0050")!.stock).toMatchObject({ disponible: 50 });
  });
});

describe("abrirPaqueteProducto", () => {
  it("convierte 1 paquete en unidades sueltas y deja registro", async () => {
    const p = await abrirPaqueteProducto(id("LIB-0042"), "Carlos"); // 4 paquetes, 0 sueltas
    expect(stock("LIB-0042")).toMatchObject({ paquetes: 3, sueltas: 100 });
    expect(p.disponibilidad.sinSueltas).toBe(false);
    expect(almacen().conversiones).toHaveLength(1);
  });

  it("no abre si no hay paquetes o no es fraccionable", async () => {
    await expect(abrirPaqueteProducto(id("LIB-0035"), "Carlos")).rejects.toThrow(ReglaNegocioError);
    await expect(abrirPaqueteProducto(id("TEC-0012"), "Carlos")).rejects.toThrow(ReglaNegocioError);
  });
});

describe("número de comprobante", () => {
  const carlos = { usuario: "carlos", nombre: "Carlos" };
  const vender = (tipo: "venta" | "consumo_interno" = "venta") =>
    registrarVenta(
      [{ productoId: id("LIB-0021"), tipo, presentacion: "unidad", cantidad: 1 }],
      carlos,
    );

  it("las ventas de prueba van numeradas en orden de fecha, desde 000001", () => {
    const { comprobantes, contadores } = almacen();
    const porFecha = [...comprobantes].sort((a, b) => a.fecha.localeCompare(b.fecha));
    expect(porFecha.map((c) => c.numero)).toEqual(
      porFecha.map((_, i) => formatoNumeroComprobante(i + 1)),
    );
    expect(contadores.comprobante).toBe(comprobantes.length);
  });

  it("cada venta toma el siguiente número, en orden y sin repetir", async () => {
    const inicio = almacen().contadores.comprobante;
    const numeros = [];
    for (let i = 0; i < 3; i++) numeros.push((await vender()).comprobante!.numero);
    expect(numeros).toEqual([1, 2, 3].map((n) => formatoNumeroComprobante(inicio + n)));
    const todos = almacen().comprobantes.map((c) => c.numero);
    expect(new Set(todos).size).toBe(todos.length);
  });

  it("un carrito sin comprobante (solo consumo interno) no gasta número", async () => {
    const inicio = almacen().contadores.comprobante;
    expect((await vender("consumo_interno")).comprobante).toBeNull();
    expect(almacen().contadores.comprobante).toBe(inicio);
    expect((await vender()).comprobante!.numero).toBe(formatoNumeroComprobante(inicio + 1));
  });

  it("una venta que falla no gasta número", async () => {
    const inicio = almacen().contadores.comprobante;
    await expect(
      registrarVenta(
        [{ productoId: id("LIB-0021"), tipo: "venta", presentacion: "unidad", cantidad: 9999 }],
        carlos,
      ),
    ).rejects.toThrow();
    expect(almacen().contadores.comprobante).toBe(inicio);
  });
});
