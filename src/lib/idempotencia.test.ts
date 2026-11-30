import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined }),
  headers: async () => ({ get: () => null }),
}));

import { registrarVenta } from "./datos/mock/api";
import { llamarBackend } from "./datos/backend/cliente";
import { ReglaNegocioError } from "./errores";
import {
  claveEnCurso,
  DURACION_CLAVE_MS,
  leerClave,
  MENSAJE_CLAVE_REUSADA,
  sinRepetir,
} from "./idempotencia";
import { almacen, reiniciarAlmacen } from "./mocks/store";

const CLAVE = "5f0c2a8e-1b7d-4c3e-9a6f-0d2b4e6a8c1f";
const peticion = (clave?: string) =>
  new Request("http://localhost/api/ventas", {
    method: "POST",
    headers: clave === undefined ? {} : { "Idempotency-Key": clave },
  });

beforeEach(() => reiniciarAlmacen());
afterEach(() => vi.unstubAllEnvs());

describe("leerClave", () => {
  it("sin cabecera: undefined (se registra normal); válida: la clave; rara: null (400)", () => {
    expect(leerClave(peticion())).toBeUndefined();
    expect(leerClave(peticion(CLAVE))).toBe(CLAVE);
    for (const mala of ["corta", "con espacios y más", "a".repeat(129), "<script>alert</script>"]) {
      expect(leerClave(peticion(mala))).toBeNull();
    }
  });
});

describe("sinRepetir con datos de prueba", () => {
  /** `null` = sin clave (un `undefined` tomaría el valor por defecto). */
  const op = (datos: unknown, clave: string | null = CLAVE) => ({
    operacion: "venta:carlos",
    clave: clave ?? undefined,
    datos,
  });

  it("la misma clave con los mismos datos registra una sola vez y devuelve lo mismo", async () => {
    const registrar = vi.fn(async () => ({ id: "V-1", total: 15 }));
    const a = await sinRepetir(op({ x: 1, y: 2 }), registrar);
    // El orden de las propiedades no importa.
    const b = await sinRepetir(op({ y: 2, x: 1 }), registrar);
    expect(registrar).toHaveBeenCalledTimes(1);
    expect(b).toEqual(a);
    expect(b).not.toBe(a); // es una copia: cambiarla no toca lo guardado
  });

  it("la misma clave con otros datos: 409, no registra", async () => {
    const registrar = vi.fn(async () => "ok");
    await sinRepetir(op({ x: 1 }), registrar);
    const error = await sinRepetir(op({ x: 2 }), registrar).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ReglaNegocioError);
    expect((error as Error).message).toBe(MENSAJE_CLAVE_REUSADA);
    expect(registrar).toHaveBeenCalledTimes(1);
  });

  it("sin clave se registra cada vez; claves u operaciones distintas no se mezclan", async () => {
    const registrar = vi.fn(async () => "ok");
    await sinRepetir(op({ x: 1 }, null), registrar);
    await sinRepetir(op({ x: 1 }, null), registrar);
    await sinRepetir(op({ x: 1 }, "otra-clave-123"), registrar);
    await sinRepetir({ ...op({ x: 1 }), operacion: "venta:ana" }, registrar);
    expect(registrar).toHaveBeenCalledTimes(4);
  });

  it("si la primera falla no se guarda: el reintento con la misma clave sí registra", async () => {
    const registrar = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new ReglaNegocioError("Sin stock"))
      .mockResolvedValueOnce("ok");
    await expect(sinRepetir(op({ x: 1 }), registrar)).rejects.toThrow("Sin stock");
    expect(await sinRepetir(op({ x: 1 }), registrar)).toBe("ok");
  });

  it("después de 24 horas la clave se olvida", async () => {
    const registrar = vi.fn(async () => "ok");
    await sinRepetir(op({ x: 1 }), registrar, 0);
    await sinRepetir(op({ x: 1 }), registrar, DURACION_CLAVE_MS);
    expect(registrar).toHaveBeenCalledTimes(1);
    await sinRepetir(op({ x: 1 }), registrar, DURACION_CLAVE_MS + 1);
    expect(registrar).toHaveBeenCalledTimes(2);
  });

  it("una venta real: el doble clic cobra una vez y el stock baja una vez", async () => {
    const p = almacen().productos.find((x) => x.codigo === "LIB-0021")!;
    const antes = p.stock.tipo === "simple" ? p.stock.disponible : -1;
    const lineas = [
      { productoId: p.id, tipo: "venta" as const, presentacion: "unidad" as const, cantidad: 2 },
    ];
    const vender = () =>
      sinRepetir(op({ lineas }), () => registrarVenta(lineas, { usuario: "carlos", nombre: "C" }));
    // Los dos clics llegan al mismo tiempo: los dos reciben la misma venta.
    const [a, b] = await Promise.all([vender(), vender()]);
    expect(b.comprobante!.numero).toBe(a.comprobante!.numero);
    expect(almacen().comprobantes.filter((c) => c.lineas[0]?.productoId === p.id)).toHaveLength(1);
    expect(p.stock).toMatchObject({ disponible: antes - 2 });
    const reintento = await vender();
    expect(reintento.comprobante!.numero).toBe(a.comprobante!.numero);
  });
});

describe("sinRepetir con el backend", () => {
  it("no guarda nada aquí: la clave viaja en la cabecera de la llamada al backend", async () => {
    vi.stubEnv("USE_MOCKS", "false");
    vi.stubEnv("BACKEND_URL", "http://backend:8080");
    const fetchSimulado = vi.fn<typeof fetch>(async () => Response.json({ ok: true }));
    vi.stubGlobal("fetch", fetchSimulado);
    try {
      expect(claveEnCurso()).toBeUndefined();
      await sinRepetir({ operacion: "venta:carlos", clave: CLAVE, datos: {} }, async () => {
        expect(claveEnCurso()).toBe(CLAVE);
        await llamarBackend("/ventas", { metodo: "POST", cuerpo: {} });
        // Una lectura dentro de la misma operación no manda la clave.
        await llamarBackend("/productos");
      });
      const cabeceras = (i: number) =>
        fetchSimulado.mock.calls[i]![1]!.headers as Record<string, string>;
      expect(cabeceras(0)["Idempotency-Key"]).toBe(CLAVE);
      expect(cabeceras(1)["Idempotency-Key"]).toBeUndefined();
      expect(almacen().idempotencia.size).toBe(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
