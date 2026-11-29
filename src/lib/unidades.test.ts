import { beforeEach, describe, expect, it } from "vitest";
import { registrarVenta } from "./api";
import { cantidadLinea } from "./comprobante";
import { almacen, reiniciarAlmacen } from "./mocks/store";
import {
  adjetivoSuelto,
  cantidadCon,
  etiquetaPresentacion,
  nombreSueltas,
  nombreUnidad,
  pluralPaquete,
  sueltasCon,
  tieneUnidadPropia,
} from "./presentacion";
import { crearDesdeFormulario, describirStock } from "./reglas/productos";
import { productoSchema } from "@/schemas/producto.schema";

beforeEach(() => reiniciarAlmacen());

const nylon = { nombreUnidad: "Yarda", fraccionable: { nombrePaquete: "Rollo" } };
const cable = { nombreUnidad: "Metro", fraccionable: { nombrePaquete: "Rollo" } };
const lapiz = { fraccionable: { nombrePaquete: "Caja" } };

describe("unidad de venta (metro, yarda, pliego…)", () => {
  it("nombre, plural y si es propia", () => {
    expect(nombreUnidad({})).toBe("Unidad");
    expect(nombreUnidad(nylon)).toBe("Yarda");
    expect(tieneUnidadPropia({})).toBe(false);
    expect(tieneUnidadPropia({ nombreUnidad: "unidad" })).toBe(false);
    expect(tieneUnidadPropia(cable)).toBe(true);
    expect(pluralPaquete("Par")).toBe("Pares");
    expect(pluralPaquete("Pliego")).toBe("Pliegos");
  });

  it("cantidades y etiquetas", () => {
    expect(cantidadCon(cable, "unidad", 15)).toBe("15 metros");
    expect(cantidadCon(cable, "unidad", 1)).toBe("1 metro");
    expect(cantidadCon(lapiz, "unidad", 3)).toBe("3 unidades");
    expect(cantidadCon(cable, "paquete", 2)).toBe("2 rollos");
    expect(etiquetaPresentacion(nylon, "unidad")).toBe("Por yarda");
    expect(etiquetaPresentacion(lapiz, "unidad")).toBe("Por unidad");
  });

  it("lo suelto con el género correcto", () => {
    expect(adjetivoSuelto("Metro", 2)).toBe("sueltos");
    expect(adjetivoSuelto("Yarda", 1)).toBe("suelta");
    expect(sueltasCon(lapiz, 5)).toBe("5 sueltas");
    expect(sueltasCon(cable, 120)).toBe("120 metros sueltos");
    expect(sueltasCon(nylon, 1)).toBe("1 yarda suelta");
    expect(nombreSueltas(lapiz)).toBe("unidades sueltas");
    expect(nombreSueltas(cable)).toBe("metros sueltos");
  });

  it("el stock del producto se describe con su unidad", () => {
    const p = almacen().productos.find((x) => x.codigo === "LIB-0080")!;
    expect(describirStock(p)).toBe("18 yardas sueltas · 2 rollos");
  });

  it("al vender por yarda el comprobante dice yardas", async () => {
    const p = almacen().productos.find((x) => x.codigo === "LIB-0080")!;
    const { comprobante } = await registrarVenta(
      [{ productoId: p.id, tipo: "venta", presentacion: "unidad", cantidad: 3 }],
      { usuario: "carlos", nombre: "Carlos" },
    );
    const linea = comprobante!.lineas[0]!;
    expect(linea.nombreUnidad).toBe("Yarda");
    expect(cantidadLinea(linea)).toBe("3 yardas");
    expect(cantidadLinea({ ...linea, nombreUnidad: undefined })).toBe("3");
  });
});

describe("formulario de producto: topes y stock ideal", () => {
  const base = {
    nombre: "Tinta Epson 544",
    codigo: "TEC-0043",
    categoria: "tecnologia" as const,
    precio: 100,
    costo: 50,
    aplicaConsumoInterno: false,
    stockInicial: 12,
  };

  it("no deja cantidades absurdas", () => {
    expect(productoSchema.safeParse({ ...base, stockReferencia: 165165151515 }).success).toBe(
      false,
    );
    expect(productoSchema.safeParse({ ...base, stockInicial: 100_001 }).success).toBe(false);
    expect(productoSchema.safeParse({ ...base, stockReferencia: 0 }).success).toBe(false);
    expect(productoSchema.safeParse({ ...base, stockReferencia: 12 }).success).toBe(true);
    const r = productoSchema.safeParse({
      ...base,
      fraccionable: { unidadesPorPaquete: 10_001, precioPaquete: 500 },
    });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toMatch(/Máximo 10,000/);
  });

  it("guarda el nombre de la unidad; 'Unidad' no se guarda", () => {
    const datos = productoSchema.parse({ ...base, nombreUnidad: "Metro" });
    expect(crearDesdeFormulario("x", datos).nombreUnidad).toBe("Metro");
    const comun = productoSchema.parse({ ...base, nombreUnidad: "Unidad" });
    expect(crearDesdeFormulario("y", comun).nombreUnidad).toBeUndefined();
    expect(productoSchema.safeParse({ ...base, nombreUnidad: "M3" }).success).toBe(false);
  });

  it("lo suelto debe ser menos de lo que trae el paquete", () => {
    const rollo = {
      ...base,
      stockInicial: 0,
      fraccionable: { unidadesPorPaquete: 305, nombrePaquete: "Rollo", precioPaquete: 3050 },
    };
    const r = productoSchema.safeParse({ ...rollo, sueltasIniciales: 305 });
    expect(r.error?.issues[0]?.message).toBe(
      "Deben ser menos de 305: si está completo, cuéntalo como rollo sin abrir",
    );
    expect(productoSchema.safeParse({ ...rollo, sueltasIniciales: 304 }).success).toBe(true);
  });
});
