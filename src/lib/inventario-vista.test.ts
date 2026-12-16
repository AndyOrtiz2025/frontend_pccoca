import { beforeEach, describe, expect, it } from "vitest";
import { obtenerInventario } from "@/lib/datos/mock/api-inventario";
import { almacen, reiniciarAlmacen } from "./mocks/store";
import {
  datosCrearProducto,
  datosDetalleProveedor,
  datosFormularioPedido,
  datosProductos,
  datosProveedores,
  productosDe,
} from "./paginas-admin";
import { SinPermisoError } from "@/lib/errores";

beforeEach(() => reiniciarAlmacen());

describe("inventario (pantalla 28)", () => {
  it("solo Paola y Oscar, cada quien sus categorías", async () => {
    await expect(obtenerInventario("empleado")).rejects.toBeInstanceOf(SinPermisoError);
    const o = await obtenerInventario("oscar");
    expect(o.filas.every((f) => f.categoria === "tecnologia")).toBe(true);
    const p = await obtenerInventario("paola");
    expect(new Set(p.filas.map((f) => f.categoria))).toEqual(new Set(["libreria", "varios"]));
  });

  it("valor a costo y a precio, conteo por estado", async () => {
    const o = await obtenerInventario("oscar");
    const usb = o.filas.find((f) => f.codigo === "TEC-0012")!;
    expect(usb).toMatchObject({ unidades: 14, valorCosto: 14 * 42, valorPrecio: 14 * 65 });
    expect(o.valorCosto).toBe(o.filas.reduce((t, f) => t + f.valorCosto, 0));
    expect(o.conteo.agotado).toBe(1);
    expect(o.conteo.ok + o.conteo.bajo + o.conteo.agotado).toBe(o.filas.length);
  });

  it("fraccionables: detalle en paquetes y sueltas; sin costo no suma", async () => {
    const p = await obtenerInventario("paola");
    const lapiz = p.filas.find((f) => f.codigo === "LIB-0045")!;
    expect(lapiz.detalle).toBe("20 cajas + 0 sueltas");
    const prod = almacen().productos.find((x) => x.codigo === "LIB-0050")!;
    delete prod.costo;
    const p2 = await obtenerInventario("paola");
    expect(p2.sinCosto).toBe(1);
    expect(p2.filas.find((f) => f.codigo === "LIB-0050")?.valorCosto).toBe(0);
  });

  it("mermas del mes a precio de venta", async () => {
    // La merma de ejemplo es de hace 7 días: los primeros días del mes cae en el mes pasado.
    const merma = almacen().movimientos.find((m) => m.id === "M-demo-2")!;
    merma.fecha = new Date().toISOString();
    const p = await obtenerInventario("paola");
    expect(p.mermas.lista[0]).toMatchObject({ nombre: "Pliego de fomi", cantidad: 2, valor: 30 });
    expect((await obtenerInventario("oscar")).mermas.lista).toEqual([]);
    // Una merma del mes pasado no cuenta.
    expect((await obtenerInventario("paola", new Date("2030-01-15T12:00:00Z"))).mermas.valor).toBe(
      0,
    );
  });
});

describe("datos de las pantallas de Paola y Oscar", () => {
  it("productos y proveedores de sus categorías", async () => {
    expect((await productosDe("oscar")).every((p) => p.categoria === "tecnologia")).toBe(true);
    const d = await datosProductos("oscar", "tecnologia");
    expect(d.codigoSugerido).toMatch(/^TEC-/);
    const prov = await datosProveedores("oscar");
    expect(prov.base).toBe("/oscar/tecnologia/proveedores");
    expect(prov.proveedores.every((p) => p.surte.includes("tecnologia"))).toBe(true);
    expect(prov.proveedores.length).toBeGreaterThan(0);
    const detalle = await datosDetalleProveedor("oscar", prov.proveedores[0]!.id);
    expect(detalle?.basePedidos).toBe("/oscar/tecnologia/pedidos");
    expect(await datosDetalleProveedor("oscar", "no-existe")).toBeNull();
  });

  it("pedidos: solo proveedores que le surten y crear producto con sus categorías", async () => {
    const f = await datosFormularioPedido("oscar");
    expect(f.categorias).toEqual(["tecnologia"]);
    expect(f.base).toBe("/oscar/tecnologia/pedidos");
    const orden = (a: string, b: string) => a.localeCompare(b);
    expect(Object.keys(f.pendientes).sort(orden)).toEqual(
      f.proveedores.map((p) => p.id).sort(orden),
    );
    const c = await datosCrearProducto("paola");
    expect(Object.keys(c.codigos)).toEqual(["libreria", "varios"]);
    expect(c.codigos.libreria).toMatch(/^LIB-/);
  });
});
