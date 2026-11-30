import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Cookie de sesión e IP de la petición, como las vería una ruta /api.
const peticion = vi.hoisted(() => ({
  token: "jwt-de-prueba" as string | undefined,
  ip: "190.56.1.20" as string | null,
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => (peticion.token ? { value: peticion.token } : undefined),
  }),
  headers: async () => ({ get: () => peticion.ip }),
}));

import { respuestaDeError } from "./auth/respuestas";
import { ErrorBackend, errorDeRespuesta, llamarBackend } from "./datos/backend/cliente";
import { conectar, rutasDePruebaActivas, usarMocks } from "./datos/fuente";
import { obtenerTramites } from "./api";

const fetchSimulado = vi.fn<typeof fetch>();
const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), {
    status,
    headers: { "Content-Type": "application/json" },
  });
const ultimaLlamada = () => {
  const [url, init] = fetchSimulado.mock.calls.at(-1)!;
  return { url: String(url), init: init!, cabeceras: init!.headers as Record<string, string> };
};

beforeEach(() => {
  vi.stubGlobal("fetch", fetchSimulado);
  vi.stubEnv("BACKEND_URL", "http://backend:8080/");
  peticion.token = "jwt-de-prueba";
  peticion.ip = "190.56.1.20";
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  fetchSimulado.mockReset();
});

describe("USE_MOCKS: datos de prueba o backend", () => {
  const mock = { sumar: (a: number, b: number) => a + b };
  const backend = { sumar: async (a: number, b: number) => -(a + b) };
  const sumar = conectar(mock, backend)("sumar");

  it("sin la variable usa los datos de prueba (lo seguro)", async () => {
    vi.stubEnv("USE_MOCKS", undefined);
    expect(usarMocks()).toBe(true);
    // Aunque la función de prueba sea síncrona, desde fuera siempre es una promesa.
    const r = sumar(2, 3);
    expect(r).toBeInstanceOf(Promise);
    expect(await r).toBe(5);
  });

  it("USE_MOCKS=false usa el backend; se decide en cada llamada", async () => {
    vi.stubEnv("USE_MOCKS", "false");
    expect(await sumar(2, 3)).toBe(-5);
    vi.stubEnv("USE_MOCKS", "true");
    expect(await sumar(2, 3)).toBe(5);
  });

  it("una función que el backend todavía no tiene responde 503 con mensaje claro", async () => {
    vi.stubEnv("USE_MOCKS", "false");
    const error = await obtenerTramites().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ErrorBackend);
    expect(error).toMatchObject({
      status: 503,
      message: "Esta parte todavía no está conectada al backend.",
      codigo: "NO_CONECTADO:obtenerTramites",
    });
    expect(fetchSimulado).not.toHaveBeenCalled();
  });

  it("con datos de prueba la misma función responde normal", async () => {
    vi.stubEnv("USE_MOCKS", undefined);
    expect((await obtenerTramites()).length).toBeGreaterThan(0);
  });
});

describe("rutas /api/e2e", () => {
  it("solo con E2E=1 y datos de prueba; con el backend no existen", () => {
    vi.stubEnv("E2E", undefined);
    vi.stubEnv("USE_MOCKS", undefined);
    expect(rutasDePruebaActivas()).toBe(false);
    vi.stubEnv("E2E", "1");
    expect(rutasDePruebaActivas()).toBe(true);
    vi.stubEnv("USE_MOCKS", "false");
    expect(rutasDePruebaActivas()).toBe(false);
  });
});

describe("las 10 fachadas", () => {
  const modulos = [
    "api",
    "api-clientes",
    "api-comentarios",
    "api-dashboard",
    "api-inventario",
    "api-recordatorios",
    "api-reportes",
    "api-servicios",
    "api-usuarios",
    "notificaciones",
  ];

  it.each(modulos)(
    "%s: cada función existe en el backend y por ahora responde 503 'no conectada'",
    async (modulo) => {
      vi.stubEnv("USE_MOCKS", "false");
      const fachada = (await import(`./${modulo}.ts`)) as Record<string, unknown>;
      const backend = (await import(`./datos/backend/${modulo}.ts`)) as Record<string, unknown>;
      const nombres = Object.keys(fachada);
      expect(nombres.length).toBeGreaterThan(0);
      const orden = (a: string, b: string) => a.localeCompare(b);
      expect(Object.keys(backend).sort(orden)).toEqual([...nombres].sort(orden));
      for (const nombre of nombres) {
        const f = fachada[nombre] as () => Promise<unknown>;
        await expect(f(), nombre).rejects.toMatchObject({
          status: 503,
          codigo: `NO_CONECTADO:${nombre}`,
        });
      }
    },
  );
});

describe("llamarBackend", () => {
  it("arma la URL con /api/v1, manda el token, la IP y no usa caché", async () => {
    fetchSimulado.mockResolvedValue(json({ ok: true }));
    const r = await llamarBackend<{ ok: boolean }>("/ventas", {
      consulta: { mes: "2026-11", vacio: undefined, todas: true },
    });
    expect(r).toEqual({ ok: true });
    const { url, init, cabeceras } = ultimaLlamada();
    expect(url).toBe("http://backend:8080/api/v1/ventas?mes=2026-11&todas=true");
    expect(init.method).toBe("GET");
    expect(init.cache).toBe("no-store");
    expect(cabeceras.Authorization).toBe("Bearer jwt-de-prueba");
    expect(cabeceras["X-Forwarded-For"]).toBe("190.56.1.20");
    expect(init.body).toBeUndefined();
  });

  it("manda el cuerpo como JSON y la clave para no registrar dos veces", async () => {
    fetchSimulado.mockResolvedValue(json({ id: "V-1" }, 201));
    await llamarBackend("/ventas", {
      metodo: "POST",
      cuerpo: { lineas: [] },
      claveIdempotencia: "clave-1",
    });
    const { init, cabeceras } = ultimaLlamada();
    expect(init.body).toBe('{"lineas":[]}');
    expect(cabeceras["Content-Type"]).toBe("application/json");
    expect(cabeceras["Idempotency-Key"]).toBe("clave-1");
  });

  it("los archivos (FormData) van tal cual, sin Content-Type propio", async () => {
    fetchSimulado.mockResolvedValue(json({ id: "P-1" }));
    const form = new FormData();
    form.set("nombre", "Cuaderno");
    await llamarBackend("/productos", { metodo: "POST", cuerpo: form });
    const { init, cabeceras } = ultimaLlamada();
    expect(init.body).toBe(form);
    expect(cabeceras["Content-Type"]).toBeUndefined();
  });

  it("rutas públicas no mandan token; sin cookie ni IP válida tampoco", async () => {
    fetchSimulado.mockImplementation(async () => json({}));
    await llamarBackend("/auth/login", { metodo: "POST", cuerpo: {}, sinSesion: true });
    expect(ultimaLlamada().cabeceras.Authorization).toBeUndefined();
    peticion.token = undefined;
    peticion.ip = "<script>";
    await llamarBackend("/catalogo");
    expect(ultimaLlamada().cabeceras.Authorization).toBeUndefined();
    expect(ultimaLlamada().cabeceras["X-Forwarded-For"]).toBeUndefined();
  });

  it("204 devuelve undefined", async () => {
    fetchSimulado.mockResolvedValue(new Response(null, { status: 204 }));
    expect(await llamarBackend("/notas/1", { metodo: "DELETE" })).toBeUndefined();
  });

  it("sin BACKEND_URL o sin conexión: 503 genérico, sin detalles", async () => {
    vi.stubEnv("BACKEND_URL", "");
    await expect(llamarBackend("/ventas")).rejects.toMatchObject({
      status: 503,
      message: "El servicio no está disponible en este momento. Intenta más tarde.",
    });
    vi.stubEnv("BACKEND_URL", "http://backend:8080");
    fetchSimulado.mockRejectedValue(new TypeError("fetch failed: ECONNREFUSED 10.0.0.5"));
    const e = (await llamarBackend("/ventas").catch((x: unknown) => x)) as ErrorBackend;
    expect(e.status).toBe(503);
    expect(e.message).not.toContain("ECONNREFUSED");
  });
});

describe("errores del backend → lo que entienden las pantallas", () => {
  it("5xx: mismo código, mensaje genérico (nunca la traza)", async () => {
    const e = await errorDeRespuesta(
      json({ message: "NullPointerException en VentaService.java:88", trace: "…" }, 500),
    );
    expect(e).toMatchObject({ status: 500 });
    expect(e.message).toBe("El servicio no está disponible en este momento. Intenta más tarde.");
  });

  it("400 de validación: el mensaje y el nombre del primer campo", async () => {
    const e = await errorDeRespuesta(
      json(
        {
          status: 400,
          code: "VALIDATION_ERROR",
          message: "La solicitud tiene datos invalidos.",
          fields: { nombre: "Escribe el nombre", precio: "Debe ser mayor a 0" },
        },
        400,
      ),
    );
    expect(e).toMatchObject({
      status: 400,
      message: "Escribe el nombre",
      campo: "nombre",
      codigo: "VALIDATION_ERROR",
    });
  });

  it("409 de negocio: el mensaje tal cual", async () => {
    const e = await errorDeRespuesta(
      json(
        {
          code: "DESCUENTO_NO_FACTIBLE",
          message: "Este descuento no es factible para la empresa.",
        },
        409,
      ),
    );
    expect(e).toMatchObject({
      status: 409,
      message: "Este descuento no es factible para la empresa.",
    });
    expect(e.campo).toBeUndefined();
  });

  it("sin cuerpo o con algo que no es JSON: mensaje genérico según el código", async () => {
    expect((await errorDeRespuesta(new Response(null, { status: 401 }))).message).toBe(
      "Tu sesión terminó. Vuelve a iniciar sesión.",
    );
    expect((await errorDeRespuesta(new Response("<html>", { status: 403 }))).message).toBe(
      "No tienes permiso para hacer esto",
    );
    expect((await errorDeRespuesta(json(["raro"], 418))).message).toBe(
      "No se pudo completar la solicitud.",
    );
    // Si solo trae `error` (formato del frontend), también sirve.
    expect((await errorDeRespuesta(json({ error: "Ya existe" }, 409))).message).toBe("Ya existe");
  });

  it("respuestaDeError devuelve { error, campo } con el mismo código", async () => {
    const r = respuestaDeError(new ErrorBackend(400, "Escribe el nombre", "nombre"));
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ error: "Escribe el nombre", campo: "nombre" });
    const sinCampo = respuestaDeError(new ErrorBackend(409, "Ya existe"));
    expect(await sinCampo.json()).toEqual({ error: "Ya existe" });
    const caido = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(respuestaDeError(new ErrorBackend(503, "No disponible")).status).toBe(503);
    expect(caido).toHaveBeenCalledWith("[backend] 503");
    caido.mockRestore();
  });
});
