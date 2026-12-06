import { beforeEach, describe, expect, it } from "vitest";
import {
  abrirPaqueteProducto,
  agregarNotaProceso,
  borrarTarjetaSat,
  cambiarEstadoProceso,
  crearTramite,
  editarNotaProceso,
  editarTramite,
  guardarTarjetaSat,
  marcarEntregado,
  obtenerArchivo,
  obtenerProcesos,
  quitarArchivoProceso,
  subirArchivosProceso,
} from "@/lib/datos/mock/api";
import { todasLasNotificaciones } from "@/lib/datos/mock/notificaciones";
import { prepararArchivos } from "./archivos";
import { almacen, reiniciarAlmacen } from "./mocks/store";
import { capitalizar, conArticulo, concordar, esFemenino } from "./presentacion";
import { nombreArchivoTarjeta } from "./tarjeta-sat-pdf";
import { tarjetaSatSchema } from "@/schemas/proceso.schema";
import { tramiteSchema } from "@/schemas/tramite.schema";
import type { TramiteEnProceso } from "@/types/proceso";

beforeEach(() => reiniciarAlmacen());

const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]);
const proceso = (id: string) => almacen().procesos.find((p) => p.id === id)!;
const tarjeta = {
  nombre: "Juan Carlos Castillo",
  nit: "1234567-8",
  contrasenaAgencia: "Agencia#2026",
  correo: "juancarlos@gmail.com",
  contrasenaCorreo: "Correo#2026",
};

describe("textos con el nombre de la caja", () => {
  it("el rollo, la caja, los paquetes y las bolsas", () => {
    expect(conArticulo("Rollo")).toBe("el rollo");
    expect(conArticulo("Caja")).toBe("la caja");
    expect(conArticulo("Paquete", true)).toBe("los paquetes");
    expect(conArticulo("Bolsa", true)).toBe("las bolsas");
    expect(concordar("complet", "Rollo")).toBe("completo");
    expect(concordar("cerrad", "Caja", true)).toBe("cerradas");
    expect(esFemenino("Unidad")).toBe(true);
    expect(capitalizar("los rollos")).toBe("Los rollos");
  });
});

describe("el Empleado elige cuántas cajas abrir", () => {
  it("si pide de más, el mensaje no dice cuántas hay", async () => {
    // Resistol demo: 3 cajas en bodega.
    await expect(abrirPaqueteProducto("p-lib-0095", "Carlos", 5, "empleado")).rejects.toThrow(
      "No hay tantas cajas cerradas, prueba con menos",
    );
    await expect(abrirPaqueteProducto("p-lib-0095", "Paola", 5, "paola")).rejects.toThrow(
      "Solo quedan 3 cerrados para abrir",
    );
    const r = await abrirPaqueteProducto("p-lib-0095", "Carlos", 2, "empleado");
    expect(r.disponibilidad.agotado).toBe(false);
    expect(almacen().productos.find((p) => p.id === "p-lib-0095")!.stock).toEqual({
      tipo: "fraccionable",
      paquetes: 1,
      sueltas: 78,
    });
  });
});

describe("notas del mostrador para Paola u Oscar", () => {
  it("el Empleado escribe, queda marcada y a Paola le llega el aviso", async () => {
    await agregarNotaProceso("empleado", "tp-3", "Carlos", "Ya revisé y todavía no está");
    const n = proceso("tp-3").notas.at(-1)!;
    expect(n).toMatchObject({ autor: "Carlos", delMostrador: true });
    const aviso = todasLasNotificaciones("paola", "paola").find((x) => x.tipo === "nota");
    expect(aviso).toMatchObject({
      titulo: "Carlos dejó una nota: Juan Carlos Castillo",
      detalle: "Ya revisé y todavía no está",
      href: "/paola/tramites/en-proceso",
    });
    // A Oscar no le llega (no es su trámite) y la nota de Paola no avisa.
    expect(todasLasNotificaciones("oscar", "oscar").some((x) => x.tipo === "nota")).toBe(false);
    await agregarNotaProceso("paola", "tp-3", "Paola", "Gracias");
    expect(proceso("tp-3").notas.at(-1)?.delMostrador).toBeUndefined();
    expect(todasLasNotificaciones("paola", "paola").filter((x) => x.tipo === "nota")).toHaveLength(
      1,
    );
  });

  it("no se puede en uno ya entregado", async () => {
    await expect(agregarNotaProceso("empleado", "tp-4", "Carlos", "Hola")).rejects.toThrow(
      "ya no está en proceso",
    );
  });

  it("cada quien corrige solo sus notas y queda marcada como editada", async () => {
    await agregarNotaProceso("empleado", "tp-3", "Carlos", "Ya lo cobré", "carlos");
    const nota = proceso("tp-3").notas.at(-1)!;
    await editarNotaProceso("empleado", "tp-3", nota.id, "  Ya lo cobré completo ", "carlos");
    expect(proceso("tp-3").notas.at(-1)).toMatchObject({ texto: "Ya lo cobré completo" });
    expect(proceso("tp-3").notas.at(-1)?.editada).toBeDefined();
    await expect(
      editarNotaProceso("empleado", "tp-3", nota.id, "Otra cosa", "ana"),
    ).rejects.toThrow("No tienes permiso");
    await expect(editarNotaProceso("empleado", "tp-3", "nada", "Hola", "carlos")).rejects.toThrow(
      "Esa nota ya no existe",
    );
  });
});

describe("archivos para entregar", () => {
  it("revisar los archivos antes de guardarlos", () => {
    expect(() => prepararArchivos([], () => "x")).toThrow("Elige al menos un archivo");
    expect(() =>
      prepararArchivos([{ nombre: "virus.pdf", datos: new Uint8Array([1, 2, 3]) }], () => "x"),
    ).toThrow("solo se aceptan PDF");
    expect(prepararArchivos([{ nombre: "a/../b.pdf", datos: PDF }], () => "AR-1")[0]?.meta).toEqual(
      { id: "AR-1", nombre: "b.pdf", tipo: "application/pdf", tamano: 8 },
    );
  });

  it("Paola sube, el mostrador descarga, Oscar no; y se puede quitar", async () => {
    const [a] = await subirArchivosProceso(
      "paola",
      "tp-3",
      [{ nombre: "constancia.pdf", datos: PDF }],
      "Paola",
    );
    expect(a).toMatchObject({ nombre: "constancia.pdf", por: "Paola" });
    expect((await obtenerArchivo("empleado", a!.id)).meta.nombre).toBe("constancia.pdf");
    expect((await obtenerArchivo("paola", a!.id)).datos).toEqual(PDF);
    await expect(obtenerArchivo("oscar", a!.id)).rejects.toThrow();
    // Los demás archivos (entradas, clientes) siguen siendo solo de Paola.
    await expect(obtenerArchivo("empleado", "AR-demo-dpi")).rejects.toThrow();
    await expect(
      subirArchivosProceso("oscar", "tp-3", [{ nombre: "x.pdf", datos: PDF }], "Oscar"),
    ).rejects.toThrow();

    await quitarArchivoProceso("paola", "tp-3", a!.id);
    expect(proceso("tp-3").archivosEntrega).toEqual([]);
    await expect(obtenerArchivo("paola", a!.id)).rejects.toThrow("El archivo no existe");
    await expect(quitarArchivoProceso("paola", "tp-3", "nada")).rejects.toThrow();
  });

  it("máximo 10 por trámite", async () => {
    const once = Array.from({ length: 11 }, (_, i) => ({ nombre: `${i}.pdf`, datos: PDF }));
    await expect(subirArchivosProceso("paola", "tp-3", once, "Paola")).rejects.toThrow(
      "Máximo 10 archivos",
    );
  });
});

describe("tarjeta SAT", () => {
  it("valida NIT y correo", () => {
    expect(tarjetaSatSchema.safeParse(tarjeta).success).toBe(true);
    expect(tarjetaSatSchema.parse({ ...tarjeta, nit: "1234567k" }).nit).toBe("1234567K");
    const mal = tarjetaSatSchema.safeParse({ ...tarjeta, nit: "abc", correo: "no-es-correo" });
    expect(mal.error?.issues.map((i) => i.path[0])).toEqual(["nit", "correo"]);
  });

  it("solo en trámites que la llevan; el mostrador la ve; Paola la borra después de entregar", async () => {
    const lista = await obtenerProcesos("paola");
    const tp3 = lista.find((p) => p.id === "tp-3") as TramiteEnProceso;
    expect(tp3.llevaTarjetaSat).toBe(true);
    expect((lista.find((p) => p.id === "tp-1") as TramiteEnProceso).llevaTarjetaSat).toBe(
      undefined,
    );
    await expect(guardarTarjetaSat("paola", "tp-1", tarjeta, "Paola")).rejects.toThrow(
      "no lleva tarjeta SAT",
    );
    await expect(guardarTarjetaSat("oscar", "tp-3", tarjeta, "Oscar")).rejects.toThrow();

    const t = await guardarTarjetaSat("paola", "tp-3", tarjeta, "Paola");
    expect(t).toMatchObject({ ...tarjeta, por: "Paola" });
    const delMostrador = (await obtenerProcesos("empleado")).find(
      (p) => p.id === "tp-3",
    ) as TramiteEnProceso;
    expect(delMostrador.tarjetaSat?.contrasenaAgencia).toBe("Agencia#2026");

    await cambiarEstadoProceso("paola", "tp-3", "listo");
    await marcarEntregado("tp-3", "Carlos");
    expect((proceso("tp-3") as TramiteEnProceso).tarjetaSat).toBeDefined();
    await expect(borrarTarjetaSat("empleado", "tp-3")).rejects.toThrow();
    await borrarTarjetaSat("paola", "tp-3");
    expect((proceso("tp-3") as TramiteEnProceso).tarjetaSat).toBeUndefined();
    await expect(borrarTarjetaSat("paola", "sp-1")).rejects.toThrow();
  });

  it("Paola marca en el catálogo qué trámites la llevan", async () => {
    const datos = tramiteSchema.parse({
      moduloId: "sat",
      nombre: "Recuperación de contraseña",
      requisitos: ["DPI"],
      precio: { tipo: "fijo", monto: 50 },
      tarjetaSat: true,
    });
    const nuevo = await crearTramite("paola", datos);
    expect(nuevo.tarjetaSat).toBe(true);
    const sin = await editarTramite("paola", nuevo.id, { ...datos, tarjetaSat: false }, "Paola");
    expect(sin.tarjetaSat).toBeUndefined();
  });

  it("nombre del archivo sin tildes ni espacios", () => {
    expect(nombreArchivoTarjeta({ nombre: "Andy Ronaldo Ramírez Ortíz" })).toBe(
      "tarjeta-sat-andy-ronaldo-ramirez-ortiz.pdf",
    );
    expect(nombreArchivoTarjeta({ nombre: "¡¡" })).toBe("tarjeta-sat-cliente.pdf");
  });
});
