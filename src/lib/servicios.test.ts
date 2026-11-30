import { beforeEach, describe, expect, it } from "vitest";
import { crearEntradaServicio, obtenerServicios } from "@/lib/datos/mock/api";
import {
  cambiarActivoServicio,
  crearServicio,
  editarServicio,
  obtenerServiciosAdmin,
} from "@/lib/datos/mock/api-servicios";
import { almacen, reiniciarAlmacen } from "./mocks/store";
import { precioDeServicio } from "./reglas/tramites";
import { servicioSchema, type ServicioInput } from "@/schemas/servicio.schema";
import { SinPermisoError } from "@/lib/errores";

beforeEach(() => reiniciarAlmacen());

const datos = (extra: Partial<ServicioInput> = {}): ServicioInput => ({
  nombre: "Limpieza de laptop",
  descripcion: "Limpieza interna y cambio de pasta térmica",
  icono: "laptop",
  precio: { tipo: "rango", monto: 100, montoMax: 200 },
  nota: undefined,
  opciones: [],
  ...extra,
});

const entrada = (servicioId: string, opcionId?: string) =>
  crearEntradaServicio(
    {
      servicioId,
      opcionId,
      equipo: "Laptop",
      falla: "Se calienta",
      accesorios: [],
      cliente: { nombre: "Juan" },
    },
    "Carlos",
  );

describe("precio de un servicio", () => {
  it("fijo, rango, según revisión o de sus opciones", () => {
    expect(precioDeServicio({ precio: { tipo: "fijo", monto: 50 }, opciones: [] })).toEqual({
      monto: 50,
    });
    expect(precioDeServicio({ precio: { tipo: "pendiente" }, opciones: [] })).toEqual({
      monto: null,
    });
    expect(
      precioDeServicio({
        precio: { tipo: "pendiente" },
        nota: "Licencia original",
        opciones: [{ precio: 250 }, { precio: 150 }],
      }),
    ).toEqual({ monto: 150, montoMax: 250, nota: "Licencia original" });
    expect(precioDeServicio({ precio: { tipo: "pendiente" }, opciones: [{ precio: 90 }] })).toEqual(
      { monto: 90 },
    );
  });

  it("valida lo que manda el navegador", () => {
    expect(servicioSchema.safeParse(datos()).success).toBe(true);
    expect(servicioSchema.safeParse({ ...datos(), icono: "otro" }).success).toBe(false);
    expect(
      servicioSchema.safeParse(datos({ precio: { tipo: "rango", monto: 200, montoMax: 100 } }))
        .error?.issues[0]?.message,
    ).toMatch(/mayor al mínimo/);
    expect(
      servicioSchema.safeParse(
        datos({
          opciones: [
            { nombre: "1 año", precio: 10 },
            { nombre: "1 AÑO", precio: 20 },
          ],
        }),
      ).success,
    ).toBe(false);
  });
});

describe("catálogo de servicios de Oscar", () => {
  it("solo Oscar lo administra", async () => {
    await expect(obtenerServiciosAdmin("paola")).rejects.toBeInstanceOf(SinPermisoError);
    await expect(crearServicio("empleado", datos())).rejects.toBeInstanceOf(SinPermisoError);
    await expect(obtenerServicios("paola")).rejects.toBeInstanceOf(SinPermisoError);
  });

  it("crear, no repetir nombres y el empleado lo ve al momento", async () => {
    const s = await crearServicio("oscar", datos());
    expect(s.precio).toEqual({ monto: 100, montoMax: 200 });
    await expect(crearServicio("oscar", datos({ nombre: "limpieza  de LAPTOP" }))).rejects.toThrow(
      /Ya existe/,
    );
    expect((await obtenerServicios("empleado")).some((x) => x.id === s.id)).toBe(true);
  });

  it("editar guarda el cambio de precio y las opciones conservan su id", async () => {
    const office = almacen().servicios.find((s) => s.id === "srv-office")!;
    await editarServicio(
      "oscar",
      office.id,
      datos({
        nombre: office.nombre,
        opciones: [
          { nombre: "6 meses", precio: 175 },
          { nombre: "2 años", precio: 400 },
        ],
      }),
      "Oscar",
    );
    const [editado] = (await obtenerServiciosAdmin("oscar")).filter((s) => s.id === office.id);
    expect(editado!.opciones?.[0]?.id).toBe("6m");
    expect(editado!.precio).toEqual({ monto: 175, montoMax: 400 });
    expect(editado!.cambios[0]).toMatchObject({ por: "Oscar", antes: { monto: 150 } });
    // Sin cambio de precio no se anota nada.
    await editarServicio(
      "oscar",
      "srv-router",
      datos({ nombre: "Router", precio: { tipo: "pendiente" } }),
      "Oscar",
    );
    expect(almacen().cambiosPrecioServicio.filter((c) => c.servicioId === "srv-router")).toEqual(
      [],
    );
    await expect(editarServicio("oscar", "no", datos(), "Oscar")).rejects.toThrow(/ya no existe/);
  });

  it("desactivar: ya no le sale al empleado ni recibe entradas; reactivar", async () => {
    await cambiarActivoServicio("oscar", "srv-camaras", false);
    expect((await obtenerServicios("empleado")).some((s) => s.id === "srv-camaras")).toBe(false);
    expect((await obtenerServiciosAdmin("oscar")).some((s) => s.id === "srv-camaras")).toBe(true);
    await expect(entrada("srv-camaras")).rejects.toThrow(/ya no se ofrece/);
    await cambiarActivoServicio("oscar", "srv-camaras", true);
    expect((await entrada("srv-camaras")).servicioNombre).toMatch(/cámaras/);
    await expect(cambiarActivoServicio("oscar", "no", true)).rejects.toThrow(/ya no existe/);
  });
});
