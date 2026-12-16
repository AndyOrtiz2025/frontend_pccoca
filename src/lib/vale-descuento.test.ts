import { beforeEach, describe, expect, it } from "vitest";
import {
  buscarVentaParaDevolucion,
  registrarDevolucion,
  registrarVenta,
  revisarVale,
} from "@/lib/datos/mock/api";
import { obtenerReporte } from "@/lib/datos/mock/api-reportes";
import { almacen, reiniciarAlmacen } from "./mocks/store";
import {
  cobradoDeLinea,
  DESCUENTO_NO_FACTIBLE,
  precioPagado,
  repartirVale,
  validarVale,
} from "./reglas/descuento";
import { revisarValeSchema, valeSchema, ventaSchema } from "@/schemas/venta.schema";
import type { LineaCarrito } from "@/types/movimiento";
import { ReglaNegocioError } from "@/lib/errores";

beforeEach(() => reiniciarAlmacen());

const carlos = { usuario: "carlos", nombre: "Carlos" };
const ahora = new Date("2026-11-25T16:00:00Z");
/** 2 cuadernos (Q 15, costo 9.50) y 1 memoria USB (Q 65, costo 42): Q 95, costó Q 61. */
const compra: LineaCarrito[] = [
  { productoId: "p-lib-0050", tipo: "venta", presentacion: "unidad", cantidad: 2 },
  { productoId: "p-tec-0012", tipo: "venta", presentacion: "unidad", cantidad: 1 },
];
const vale = { monto: 20, autorizo: "Paola" as const, motivo: "Cliente frecuente" };

describe("reglas del vale", () => {
  it("no deja vender por debajo del costo ni dar todo gratis", () => {
    expect(validarVale(95, 61, 20)).toBeNull();
    expect(validarVale(95, 61, 34)).toBeNull(); // queda justo en el costo
    expect(validarVale(95, 61, 34.01)).toBe(DESCUENTO_NO_FACTIBLE);
    expect(validarVale(95, 0, 95)).toMatch(/igual o mayor/);
    expect(validarVale(95, 61, 0)).toMatch(/monto/);
    expect(validarVale(95, 61, 1.234)).toMatch(/2 decimales/);
    expect(validarVale(0, 0, 5)).toMatch(/se cobran/);
  });

  it("reparte el vale al centavo y la suma da exacta", () => {
    expect(repartirVale([30, 65], 20)).toEqual([6.31, 13.69]);
    expect(repartirVale([10, 10, 10], 10)).toEqual([3.34, 3.33, 3.33]);
    expect(repartirVale([0, 0], 5)).toEqual([0, 0]);
    expect(cobradoDeLinea({ subtotal: 30, descuento: 6.31 })).toBe(23.69);
    expect(cobradoDeLinea({ subtotal: 30 })).toBe(30);
    expect(precioPagado({ subtotal: 30, cantidad: 2, precioUnitario: 15 })).toBe(15);
    expect(precioPagado({ subtotal: 30, descuento: 6, cantidad: 2, precioUnitario: 15 })).toBe(12);
  });

  it("valida lo que manda el navegador", () => {
    expect(valeSchema.safeParse(vale).success).toBe(true);
    expect(valeSchema.safeParse({ ...vale, autorizo: "Carlos" }).error?.issues[0]?.message).toMatch(
      /quién autorizó/,
    );
    expect(valeSchema.safeParse({ ...vale, motivo: " a " }).success).toBe(false);
    expect(valeSchema.safeParse({ ...vale, monto: 0 }).success).toBe(false);
    expect(ventaSchema.safeParse({ lineas: compra, vale }).success).toBe(true);
    expect(revisarValeSchema.safeParse({ lineas: compra, monto: 5 }).success).toBe(true);
  });
});

describe("vale en la venta", () => {
  it("revisar: responde el total sin decir costos; si deja pérdida, no se puede", async () => {
    const r = await revisarVale(compra, 20);
    expect(r).toEqual({ subtotal: 95, descuento: 20, total: 75 });
    expect(JSON.stringify(r)).not.toMatch(/costo|ganancia/i);
    await expect(revisarVale(compra, 40)).rejects.toThrow(DESCUENTO_NO_FACTIBLE);
    await expect(
      revisarVale([{ ...compra[0]!, productoId: "no-existe" }], 5),
    ).rejects.toBeInstanceOf(ReglaNegocioError);
  });

  it("la venta guarda subtotal, vale y total; el stock se descuenta igual", async () => {
    const { comprobante } = await registrarVenta(compra, carlos, ahora, vale);
    expect(comprobante).toMatchObject({ subtotal: 95, total: 75, vale });
    expect(comprobante!.lineas.map((l) => l.descuento)).toEqual([6.31, 13.69]);
    expect(JSON.stringify(comprobante)).not.toMatch(/costo/i);
    expect(almacen().productos.find((p) => p.id === "p-tec-0012")!.stock).toMatchObject({
      disponible: 13,
    });
  });

  it("si el vale deja pérdida no se registra nada (ni stock)", async () => {
    await expect(registrarVenta(compra, carlos, ahora, { ...vale, monto: 50 })).rejects.toThrow(
      DESCUENTO_NO_FACTIBLE,
    );
    expect(almacen().comprobantes.at(-1)?.vale).toBeUndefined();
    expect(almacen().productos.find((p) => p.id === "p-tec-0012")!.stock).toMatchObject({
      disponible: 14,
    });
  });

  it("devolución: vale lo que pagó de verdad y en partes suma exacto", async () => {
    const { comprobante } = await registrarVenta(compra, carlos, ahora, vale);
    const buscada = await buscarVentaParaDevolucion(comprobante!.numero, ahora);
    expect(buscada!.lineas[0]!.precioUnitario).toBe(11.85);
    const devolver = async (segunda = false) =>
      registrarDevolucion(
        {
          comprobanteId: comprobante!.id,
          devuelto: [
            {
              productoId: "p-lib-0050",
              presentacion: "unidad",
              cantidad: 1,
              estado: "buen_estado",
            },
          ],
          llevo: [{ productoId: "p-lib-0050", presentacion: "unidad", cantidad: 2 }],
          ...(segunda && { autorizo: { por: "Paola" as const, motivo: "devuelve el otro" } }),
        },
        carlos,
        ahora,
      );
    const a = await devolver();
    // La boleta ya se usó: la segunda necesita autorización.
    const b = await devolver(true);
    const valores = [a, b].map((r) => r.devolucion.devuelto[0]!.subtotal);
    expect(valores[0]! + valores[1]!).toBeCloseTo(23.69, 2);
  });

  it("reportes: cada quien resta su parte del vale y ve quién lo autorizó", async () => {
    await registrarVenta(compra, carlos, ahora, vale);
    const paola = await obtenerReporte("paola", "2026-11", ahora);
    const oscar = await obtenerReporte("oscar", "2026-11", ahora);
    expect(paola.descuentos).toMatchObject({
      cantidad: 1,
      total: 6.31,
      porAutorizo: { Paola: 6.31, Oscar: 0 },
    });
    expect(paola.descuentos.lista[0]).toMatchObject({ autorizo: "Paola", atendio: "Carlos" });
    expect(oscar.descuentos.total).toBe(13.69);
    const sinVale = await (async () => {
      reiniciarAlmacen();
      await registrarVenta(compra, carlos, ahora);
      return obtenerReporte("paola", "2026-11", ahora);
    })();
    expect(centavosDif(sinVale.ventasProductos, paola.ventasProductos)).toBe(6.31);
  });
});

const centavosDif = (x: number, y: number) => Math.round((x - y) * 100) / 100;
