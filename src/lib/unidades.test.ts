import { beforeEach, describe, expect, it } from "vitest";
import { registrarVenta } from "@/lib/datos/mock/api";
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
    const alerta = (bajo: number, medio: number) =>
      productoSchema.safeParse({ ...base, alerta: { bajo, medio } });
    expect(alerta(7, 165165151515).success).toBe(false);
    expect(productoSchema.safeParse({ ...base, stockInicial: 100_001 }).success).toBe(false);
    expect(alerta(0, 0).success).toBe(false);
    // El medio tiene que ser mayor que el bajo.
    expect(alerta(10, 10).error?.issues[0]?.message).toMatch(/mayor que el stock bajo/);
    expect(alerta(5, 12).success).toBe(true);
    expect(alerta(0, 1).success).toBe(true);
    const r = productoSchema.safeParse({
      ...base,
      fraccionable: { unidadesPorPaquete: 10_001, costoPaquete: 12, precioPaquete: 500 },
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

  it("lo suelto puede ser más de lo que trae un paquete (varios abiertos)", () => {
    const rollo = {
      ...base,
      stockInicial: 0,
      fraccionable: {
        unidadesPorPaquete: 12,
        costoPaquete: 12,
        nombrePaquete: "Caja",
        precioPaquete: 22,
      },
    };
    const datos = productoSchema.parse({ ...rollo, sueltasIniciales: 15 });
    expect(crearDesdeFormulario("x", datos).stock).toEqual({
      tipo: "fraccionable",
      paquetes: 0,
      sueltas: 15,
    });
  });
});

describe("productos con nombre igual o parecido", () => {
  const lista = [
    {
      id: "1",
      codigo: "LIB-0080",
      nombre: "Nylon adhesivo transparente",
      categoria: "libreria" as const,
      activo: true,
    },
    {
      id: "2",
      codigo: "LIB-0034",
      nombre: "Folder tamaño carta",
      categoria: "libreria" as const,
      activo: true,
    },
    {
      id: "3",
      codigo: "TEC-0043",
      nombre: "Tinta Epson 544",
      categoria: "tecnologia" as const,
      activo: false,
    },
  ];

  it("igual sin contar mayúsculas, tildes ni espacios", async () => {
    const { productosParecidos } = await import("./reglas/productos");
    expect(productosParecidos(lista, "  tinta  EPSON 544 ", "tecnologia")).toEqual([
      { id: "3", codigo: "TEC-0043", nombre: "Tinta Epson 544", activo: false, igual: true },
    ]);
    // En otra categoría no cuenta.
    expect(productosParecidos(lista, "Tinta Epson 544", "libreria")).toEqual([]);
    // Al editar, no se compara consigo mismo.
    expect(productosParecidos(lista, "Tinta Epson 544", "tecnologia", "3")).toEqual([]);
  });

  it("parecido por error de dedo o por ser el inicio del nombre", async () => {
    const { productosParecidos } = await import("./reglas/productos");
    expect(productosParecidos(lista, "Naylon", "libreria").map((x) => x.codigo)).toEqual([
      "LIB-0080",
    ]);
    expect(productosParecidos(lista, "Folder tamano carta", "libreria")[0]?.igual).toBe(true);
    // Distintos de verdad: no avisa.
    expect(productosParecidos(lista, "Folder tamaño oficio", "libreria")).toEqual([]);
    expect(productosParecidos(lista, "Cuaderno", "libreria")).toEqual([]);
    expect(productosParecidos(lista, "ab", "libreria")).toEqual([]);
  });

  it("al crear avisa; confirmado se guarda igual", async () => {
    const { crearProducto } = await import("./datos/mock/api");
    const { ProductoParecidoError } = await import("./errores");
    const datos = productoSchema.parse({
      nombre: "Naylon",
      codigo: "LIB-0090",
      categoria: "libreria",
      precio: 3.5,
      costo: 2,
      aplicaConsumoInterno: false,
      stockInicial: 0,
    });
    const error = await crearProducto("paola", datos).catch((e) => e);
    expect(error).toBeInstanceOf(ProductoParecidoError);
    expect(error.parecidos[0].codigo).toBe("LIB-0080");
    expect(error.message).toBe("Hay productos con un nombre parecido");
    const creado = await crearProducto("paola", datos, undefined, true);
    expect(creado.nombre).toBe("Naylon");
  });

  it("al editar solo avisa si cambia el nombre", async () => {
    const { editarProducto } = await import("./datos/mock/api");
    const { ProductoParecidoError } = await import("./errores");
    const p = almacen().productos.find((x) => x.codigo === "LIB-0034")!;
    const base = productoSchema.parse({
      nombre: p.nombre,
      codigo: p.codigo,
      categoria: "libreria",
      precio: 2,
      aplicaConsumoInterno: false,
      stockInicial: 0,
      fraccionable: { unidadesPorPaquete: 100, costoPaquete: 12, precioPaquete: 150 },
    });
    await editarProducto("paola", p.id, base);
    const renombrado = { ...base, nombre: "Folder tamaño oficio" };
    const e = await editarProducto("paola", p.id, renombrado).catch((x) => x);
    expect(e).toBeInstanceOf(ProductoParecidoError);
    expect(e.message).toMatch(/^Ya existe un producto con ese nombre/);
  });
});
