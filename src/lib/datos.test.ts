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
import { noConectado, siNoEstaConectado } from "./datos/backend/no-conectado";
import { conectar, rutasDePruebaActivas, usarMocks } from "./datos/fuente";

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
  // Una parte que el backend todavía no tuviera (hoy ya están todas conectadas).
  const delMock: (rol: string, mes: string) => Promise<{ dueno: string }> = async () => ({
    dueno: "paola",
  });
  const reporte = conectar(
    { obtenerReporte: delMock },
    { obtenerReporte: noConectado("obtenerReporte") },
  )("obtenerReporte");

  it("sin la variable usa los datos de prueba (lo seguro)", async () => {
    vi.stubEnv("USE_MOCKS", undefined);
    expect(usarMocks()).toBe(true);
    // Aunque la función de prueba sea síncrona, desde fuera siempre es una promesa.
    const r = sumar(2, 3);
    expect(r).toBeInstanceOf(Promise);
    expect(await r).toBe(5);
  });

  it("en producción, sin la variable, usa el backend (nunca datos de prueba por olvido)", () => {
    vi.stubEnv("USE_MOCKS", undefined);
    vi.stubEnv("NODE_ENV", "production");
    expect(usarMocks()).toBe(false);
    vi.stubEnv("USE_MOCKS", "true");
    expect(usarMocks()).toBe(true);
    vi.stubEnv("USE_MOCKS", " FALSE ");
    expect(usarMocks()).toBe(false);
  });

  it("USE_MOCKS=false usa el backend; se decide en cada llamada", async () => {
    vi.stubEnv("USE_MOCKS", "false");
    expect(await sumar(2, 3)).toBe(-5);
    vi.stubEnv("USE_MOCKS", "true");
    expect(await sumar(2, 3)).toBe(5);
  });

  it("una función que el backend todavía no tiene responde 503 con mensaje claro", async () => {
    vi.stubEnv("USE_MOCKS", "false");
    const error = await reporte("paola", "2026-11").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ErrorBackend);
    expect(error).toMatchObject({
      status: 503,
      message: "Esta parte todavía no está conectada al backend.",
      codigo: "NO_CONECTADO:obtenerReporte",
    });
    expect(fetchSimulado).not.toHaveBeenCalled();
  });

  it("con datos de prueba la misma función responde normal", async () => {
    vi.stubEnv("USE_MOCKS", undefined);
    expect(await reporte("paola", "2026-11")).toHaveProperty("dueno", "paola");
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

/** Módulos que ya están conectados al backend (el resto todavía responde 503). */
const CONECTADOS = new Set([
  "api-usuarios",
  "api-inventario",
  "api-servicios",
  "api-clientes",
  "api-comentarios",
  "api-recordatorios",
  "api-dashboard",
  "notificaciones",
  "api-reportes",
  "api-caja",
]);
/** Funciones de módulos a medio conectar que ya llaman al backend (PR 3: productos y proveedores). */
const FUNCIONES_CONECTADAS = new Set([
  "obtenerContadores",
  "obtenerResumenEmpleado",
  "abrirPaqueteProducto",
  "administrarSubcategoria",
  "agregarCargo",
  "agregarNotaProceso",
  "borrarTarjetaSat",
  "buscarVentaParaDevolucion",
  "cambiarActivoProducto",
  "cambiarActivoProveedor",
  "cambiarActivoTramite",
  "cambiarEstadoProceso",
  "cambiarPrecioProducto",
  "cancelarPrecioProgramado",
  "cerrarPedido",
  "convertirEntrada",
  "crearCuenta",
  "crearEntradaServicio",
  "crearEntradaTramite",
  "crearModuloTramite",
  "crearPedido",
  "crearProducto",
  "crearProveedor",
  "crearTramite",
  "definirCobro",
  "descartarEntrada",
  "editarCargo",
  "editarCuenta",
  "editarNotaProceso",
  "editarPedido",
  "editarProducto",
  "editarProveedor",
  "editarTramite",
  "eliminarCuenta",
  "eliminarModuloTramite",
  "guardarTarjetaSat",
  "marcarEntradaLeida",
  "marcarEntregado",
  "moverModuloTramite",
  "obtenerArchivo",
  "obtenerCuenta",
  "obtenerCuentas",
  "obtenerDetalleProveedor",
  "obtenerDevoluciones",
  "obtenerEntradas",
  "obtenerHistorial",
  "obtenerHistorialProducto",
  "obtenerImagen",
  "obtenerModulosTramite",
  "obtenerPedido",
  "obtenerPedidos",
  "obtenerPendientesAnteriores",
  "obtenerProcesos",
  "obtenerProductosAdmin",
  "obtenerProductosPorProveedor",
  "obtenerProveedores",
  "obtenerProveedoresAdmin",
  "obtenerResumenPendientes",
  "obtenerServicios",
  "obtenerSubcategorias",
  "obtenerTodosParaVenta",
  "obtenerTramites",
  "obtenerTramitesAdmin",
  "pagarCargos",
  "quitarArchivoProceso",
  "recibirPedido",
  "registrarAbono",
  "registrarCompra",
  "registrarDevolucion",
  "registrarMermaAdmin",
  "registrarVenta",
  "renombrarModuloTramite",
  "resolverReclamo",
  "revisarVale",
  "subirArchivosProceso",
  "sugerirCodigo",
  "vaciarHistorial",
]);

describe("las 11 fachadas", () => {
  const modulos = [
    "api",
    "api-caja",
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
    "%s: cada función existe en el backend y, si no está conectado, responde 503 'no conectada'",
    async (modulo) => {
      vi.stubEnv("USE_MOCKS", "false");
      const fachada = (await import(`./${modulo}.ts`)) as Record<string, unknown>;
      const backend = (await import(`./datos/backend/${modulo}.ts`)) as Record<string, unknown>;
      const nombres = Object.keys(fachada);
      expect(nombres.length).toBeGreaterThan(0);
      const orden = (a: string, b: string) => a.localeCompare(b);
      expect(Object.keys(backend).sort(orden)).toEqual([...nombres].sort(orden));
      if (CONECTADOS.has(modulo)) return;
      for (const nombre of nombres.filter((n) => !FUNCIONES_CONECTADAS.has(n))) {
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

describe("usuarios y sesión contra el backend", () => {
  beforeEach(() => vi.stubEnv("USE_MOCKS", "false"));

  it("cada función llama a su ruta con el método y el cuerpo correctos", async () => {
    const u = await import("./api-usuarios");
    const sesion = { usuario: "paola", nombre: "Paola", rol: "paola" as const };
    const casos: [() => Promise<unknown>, string, string, unknown][] = [
      [() => u.obtenerEmpleados("oscar"), "GET", "/usuarios", undefined],
      [
        () => u.asignarContrasena("oscar", "luis.p", "luis2026"),
        "POST",
        "/usuarios/luis.p/contrasena",
        { nueva: "luis2026" },
      ],
      [
        () => u.cambiarActivoEmpleado("oscar", "luis", false),
        "POST",
        "/usuarios/luis/activo",
        { activo: false },
      ],
      [
        () => u.editarEmpleado("oscar", "luis", { nombre: "Luis" }),
        "PATCH",
        "/usuarios/luis",
        { nombre: "Luis" },
      ],
      [() => u.eliminarEmpleado("oscar", "luis"), "DELETE", "/usuarios/luis", undefined],
      [() => u.obtenerPerfil(sesion), "GET", "/perfil", undefined],
      [
        () => u.editarPerfil(sesion, { nombre: "Paola", correo: "p@x.com" }),
        "PATCH",
        "/perfil",
        { nombre: "Paola", correo: "p@x.com" },
      ],
      [
        () => u.restablecerConToken("t".repeat(43), "nueva2026"),
        "POST",
        "/auth/password/reset",
        { token: "t".repeat(43), nueva: "nueva2026" },
      ],
    ];
    for (const [llamar, metodo, ruta, cuerpo] of casos) {
      fetchSimulado.mockResolvedValueOnce(
        metodo === "GET" ? json([]) : new Response(null, { status: 204 }),
      );
      await llamar();
      const { url, init } = ultimaLlamada();
      expect(url, ruta).toBe(`http://backend:8080/api/v1${ruta}`);
      expect(init.method ?? "GET").toBe(metodo);
      expect(init.body === undefined ? undefined : JSON.parse(String(init.body))).toEqual(cuerpo);
    }
  });

  it("crear un empleado devuelve lo que responde el backend", async () => {
    const u = await import("./api-usuarios");
    const vista = {
      usuario: "luis",
      nombre: "Luis",
      rol: "empleado",
      activo: true,
      creado: "2026-12-05T17:00:00Z",
    };
    fetchSimulado.mockResolvedValueOnce(json(vista, 201));
    const datos = { nombre: "Luis", usuario: "luis", nueva: "luis2026", confirmar: "luis2026" };
    expect(await u.crearEmpleado("oscar", datos)).toEqual(vista);
    expect(JSON.parse(String(ultimaLlamada().init.body))).toEqual(datos);
  });

  it("sugerir usuario manda el nombre y devuelve solo el usuario", async () => {
    const u = await import("./api-usuarios");
    fetchSimulado.mockResolvedValueOnce(json({ usuario: "luis.p" }));
    expect(await u.sugerirUsuario("Luis Pérez")).toBe("luis.p");
    expect(ultimaLlamada().url).toBe(
      "http://backend:8080/api/v1/usuarios/sugerir?nombre=Luis+P%C3%A9rez",
    );
  });

  it("cambiar mi contraseña sigue con la misma sesión", async () => {
    const u = await import("./api-usuarios");
    const sesion = { usuario: "oscar", nombre: "Oscar", rol: "oscar" as const };
    fetchSimulado.mockResolvedValueOnce(new Response(null, { status: 204 }));
    expect(await u.cambiarMiContrasena(sesion, "pccoca2026", "oscar2027")).toEqual(sesion);
    expect(JSON.parse(String(ultimaLlamada().init.body))).toEqual({
      actual: "pccoca2026",
      nueva: "oscar2027",
    });
  });

  it("olvidé mi contraseña: el backend manda el correo y aquí nunca se ve el token", async () => {
    const u = await import("./api-usuarios");
    fetchSimulado.mockResolvedValueOnce(json({ mensaje: "ok" }));
    expect(await u.solicitarRestablecer("paola@pccoca.com")).toBeNull();
    const { url, cabeceras } = ultimaLlamada();
    expect(url).toBe("http://backend:8080/api/v1/auth/password/forgot");
    expect(cabeceras.Authorization).toBeUndefined();
  });

  it("la sesión la confirma el backend; si ya no vale (401) es null", async () => {
    const u = await import("./api-usuarios");
    const sesion = { usuario: "carlos", nombre: "Carlos", rol: "empleado" as const };
    fetchSimulado.mockResolvedValueOnce(json({ ...sesion, nombre: "Carlos López" }));
    expect(await u.sesionVigente(sesion)).toEqual({ ...sesion, nombre: "Carlos López" });
    expect(ultimaLlamada().url).toBe("http://backend:8080/api/v1/auth/sesion");

    fetchSimulado.mockResolvedValueOnce(json({ code: "UNAUTHORIZED", message: "x" }, 401));
    expect(await u.sesionVigente(sesion)).toBeNull();

    // Si el backend falla no es "sesión cerrada": se avisa el error.
    fetchSimulado.mockResolvedValueOnce(json({}, 500));
    await expect(u.sesionVigente(sesion)).rejects.toMatchObject({ status: 500 });
  });
});

describe("lo que comparten todas las pantallas mientras su módulo no está conectado", () => {
  it("usa el valor vacío si la parte no está conectada", async () => {
    vi.stubEnv("USE_MOCKS", "false");
    expect(await siNoEstaConectado(noConectado("obtenerReporte")(), null)).toBeNull();
  });

  it("cualquier otro error sí se avisa", async () => {
    const caido = Promise.reject(new ErrorBackend(503, "El servicio no está disponible"));
    await expect(siNoEstaConectado(caido, [])).rejects.toMatchObject({ status: 503 });
  });

  it("si responde, devuelve lo que respondió", async () => {
    expect(await siNoEstaConectado(Promise.resolve([1, 2]), [])).toEqual([1, 2]);
  });
});

describe("productos, inventario y proveedores contra el backend", () => {
  beforeEach(() => vi.stubEnv("USE_MOCKS", "false"));

  const datosProducto = {
    nombre: "Cuaderno",
    codigo: "LIB-0010",
    categoria: "libreria" as const,
    precio: 12,
    costo: 7.5,
    aplicaConsumoInterno: false,
    stockInicial: 10,
    alerta: { bajo: 7, medio: 20 },
  };

  it("cada función llama a su ruta con el método y el cuerpo correctos", async () => {
    const api = await import("./api");
    const { obtenerInventario } = await import("./api-inventario");
    const servicios = await import("./api-servicios");
    const casos: [() => Promise<unknown>, string, string, unknown][] = [
      [() => api.obtenerTodosParaVenta(), "GET", "/productos/venta", undefined],
      [
        () => api.obtenerProductosAdmin("paola", "libreria"),
        "GET",
        "/productos?categoria=libreria",
        undefined,
      ],
      [
        () => api.cambiarActivoProducto("paola", "p1", false),
        "POST",
        "/productos/p1/activo",
        { activo: false },
      ],
      [
        () => api.abrirPaqueteProducto("p1", "carlos", 2),
        "POST",
        "/productos/p1/abrir-paquete",
        { cantidad: 2 },
      ],
      [
        () =>
          api.registrarVenta(
            [{ productoId: "p1", tipo: "venta", presentacion: "unidad", cantidad: 2 }],
            { usuario: "carlos", nombre: "Carlos" },
            new Date(),
            { monto: 5, autorizo: "Paola", motivo: "Cliente frecuente" },
          ),
        "POST",
        "/ventas",
        {
          lineas: [{ productoId: "p1", tipo: "venta", presentacion: "unidad", cantidad: 2 }],
          vale: { monto: 5, autorizo: "Paola", motivo: "Cliente frecuente" },
        },
      ],
      [
        () =>
          api.registrarVenta(
            [
              {
                productoId: "p1",
                tipo: "merma",
                presentacion: "unidad",
                cantidad: 1,
                motivo: "Roto",
              },
            ],
            { usuario: "carlos", nombre: "Carlos" },
          ),
        "POST",
        "/ventas",
        {
          lineas: [
            {
              productoId: "p1",
              tipo: "merma",
              presentacion: "unidad",
              cantidad: 1,
              motivo: "Roto",
            },
          ],
        },
      ],
      [
        () =>
          api.revisarVale(
            [{ productoId: "p1", tipo: "venta", presentacion: "unidad", cantidad: 2 }],
            5,
          ),
        "POST",
        "/ventas/vale",
        {
          lineas: [{ productoId: "p1", tipo: "venta", presentacion: "unidad", cantidad: 2 }],
          monto: 5,
        },
      ],
      [
        () =>
          api.registrarMermaAdmin(
            "paola",
            { productoId: "p1", presentacion: "unidad", cantidad: 1, motivo: "Rota" },
            "Paola",
          ),
        "POST",
        "/productos/p1/merma",
        { presentacion: "unidad", cantidad: 1, motivo: "Rota" },
      ],
      [
        () =>
          api.cambiarPrecioProducto("paola", "p1", {
            presentacion: "unidad",
            precio: 14,
            cuando: "al_acabarse",
          }),
        "POST",
        "/productos/p1/precio",
        { presentacion: "unidad", precio: 14, cuando: "al_acabarse" },
      ],
      [
        () => api.cancelarPrecioProgramado("paola", "p1"),
        "DELETE",
        "/productos/p1/precio",
        undefined,
      ],
      [
        () => api.obtenerHistorialProducto("paola", "p1"),
        "GET",
        "/productos/p1/historial",
        undefined,
      ],
      [
        () => api.obtenerSubcategorias("paola", "varios"),
        "GET",
        "/subcategorias?categoria=varios",
        undefined,
      ],
      [
        () =>
          api.administrarSubcategoria("paola", {
            accion: "crear",
            categoria: "libreria",
            nombre: "Papel",
          }),
        "POST",
        "/subcategorias",
        { accion: "crear", categoria: "libreria", nombre: "Papel" },
      ],
      [() => api.obtenerProveedores(), "GET", "/proveedores", undefined],
      [() => api.obtenerProveedoresAdmin("oscar"), "GET", "/proveedores/resumen", undefined],
      [() => api.obtenerProductosPorProveedor("oscar"), "GET", "/proveedores/productos", undefined],
      [
        () => api.crearProveedor("paola", { nombre: "Xela", surte: ["libreria"] }),
        "POST",
        "/proveedores",
        { nombre: "Xela", surte: ["libreria"] },
      ],
      [
        () => api.editarProveedor("paola", "v1", { nombre: "Xela", surte: ["varios"] }),
        "PATCH",
        "/proveedores/v1",
        { nombre: "Xela", surte: ["varios"] },
      ],
      [
        () => api.cambiarActivoProveedor("paola", "v1", true),
        "POST",
        "/proveedores/v1/activo",
        { activo: true },
      ],
      [() => obtenerInventario("paola"), "GET", "/inventario", undefined],
      [
        () =>
          api.registrarCompra(
            "paola",
            {
              proveedorId: "v1",
              fecha: "2026-12-01",
              lineas: [
                {
                  productoId: "p1",
                  presentacion: "unidad" as const,
                  cantidad: 5,
                  danadas: 1,
                  costoUnitario: 8,
                },
              ],
            },
            "Paola",
          ),
        "POST",
        "/compras",
        {
          proveedorId: "v1",
          fecha: "2026-12-01",
          lineas: [
            {
              productoId: "p1",
              presentacion: "unidad" as const,
              cantidad: 5,
              danadas: 1,
              costoUnitario: 8,
            },
          ],
        },
      ],
      [
        () => api.resolverReclamo("paola", "r1", { estado: "reembolsado", monto: 4 }, "Paola"),
        "POST",
        "/reclamos/r1/resolver",
        { estado: "reembolsado", monto: 4 },
      ],
      [() => api.obtenerPedidos("paola"), "GET", "/pedidos", undefined],
      [() => api.obtenerPedido("paola", "d1"), "GET", "/pedidos/d1", undefined],
      [
        () => api.obtenerPendientesAnteriores("paola", "v1"),
        "GET",
        "/pedidos/pendientes?proveedorId=v1",
        undefined,
      ],
      [
        () =>
          api.crearPedido(
            "paola",
            {
              proveedorId: "v1",
              lineas: [{ productoId: "p1", presentacion: "unidad" as const, cantidad: 10 }],
            },
            "Paola",
          ),
        "POST",
        "/pedidos",
        {
          proveedorId: "v1",
          lineas: [{ productoId: "p1", presentacion: "unidad" as const, cantidad: 10 }],
        },
      ],
      [
        () =>
          api.editarPedido("paola", "d1", {
            proveedorId: "v1",
            lineas: [{ productoId: "p1", presentacion: "unidad" as const, cantidad: 10 }],
          }),
        "PATCH",
        "/pedidos/d1",
        {
          proveedorId: "v1",
          lineas: [{ productoId: "p1", presentacion: "unidad" as const, cantidad: 10 }],
        },
      ],
      [
        () =>
          api.recibirPedido(
            "paola",
            "d1",
            {
              fecha: "2026-12-01",
              lineas: [
                {
                  lineaId: "l1",
                  presentacion: "unidad" as const,
                  buenas: 2,
                  danadas: 0,
                  costoUnitario: 8,
                  noEsperarResto: false,
                },
              ],
              cancelar: ["l2"],
            },
            "Paola",
          ),
        "POST",
        "/pedidos/d1/recibir",
        {
          fecha: "2026-12-01",
          lineas: [
            {
              lineaId: "l1",
              presentacion: "unidad" as const,
              buenas: 2,
              danadas: 0,
              costoUnitario: 8,
              noEsperarResto: false,
            },
          ],
          cancelar: ["l2"],
        },
      ],
      [() => api.cerrarPedido("paola", "d1"), "POST", "/pedidos/d1/cerrar", undefined],
      [
        () => api.buscarVentaParaDevolucion("No. 000245"),
        "GET",
        "/devoluciones/venta?numero=No.+000245",
        undefined,
      ],
      [
        () =>
          api.registrarDevolucion(
            {
              comprobanteId: "c1",
              devuelto: [
                {
                  productoId: "p1",
                  presentacion: "unidad" as const,
                  cantidad: 1,
                  estado: "buen_estado" as const,
                },
              ],
              llevo: [{ productoId: "p2", presentacion: "unidad" as const, cantidad: 1 }],
            },
            { usuario: "carlos", nombre: "Carlos" },
          ),
        "POST",
        "/devoluciones",
        {
          comprobanteId: "c1",
          devuelto: [
            {
              productoId: "p1",
              presentacion: "unidad" as const,
              cantidad: 1,
              estado: "buen_estado" as const,
            },
          ],
          llevo: [{ productoId: "p2", presentacion: "unidad" as const, cantidad: 1 }],
        },
      ],
      [() => api.obtenerDevoluciones("paola"), "GET", "/devoluciones", undefined],
      [() => api.obtenerCuentas("empleado"), "GET", "/cuentas", undefined],
      [() => api.obtenerModulosTramite(), "GET", "/tramites/modulos", undefined],
      [
        () =>
          api.crearEntradaServicio(
            {
              cliente: { nombre: "Juan" },
              equipo: "Laptop" as const,
              falla: "No enciende",
              accesorios: [],
            },
            "Carlos",
          ),
        "POST",
        "/entradas/servicio",
        {
          cliente: { nombre: "Juan" },
          equipo: "Laptop" as const,
          falla: "No enciende",
          accesorios: [],
        },
      ],
      [() => api.obtenerEntradas("paola"), "GET", "/entradas", undefined],
      [() => api.marcarEntradaLeida("paola", "e1"), "POST", "/entradas/e1/leida", undefined],
      [
        () => api.descartarEntrada("paola", "e1", "Paola"),
        "POST",
        "/entradas/e1/descartar",
        undefined,
      ],
      [() => api.convertirEntrada("paola", "e1"), "POST", "/entradas/e1/convertir", undefined],
      [() => api.obtenerProcesos("empleado"), "GET", "/procesos", undefined],
      [
        () => api.cambiarEstadoProceso("paola", "p1", "listo"),
        "POST",
        "/procesos/p1/estado",
        { estado: "listo" },
      ],
      [
        () => api.definirCobro("oscar", "p1", 150, "Revisión"),
        "POST",
        "/procesos/p1/cobro",
        { total: 150, detalle: "Revisión" },
      ],
      [
        () => api.agregarNotaProceso("paola", "p1", "Paola", "Hola", "paola"),
        "POST",
        "/procesos/p1/notas",
        { texto: "Hola" },
      ],
      [
        () => api.editarNotaProceso("paola", "p1", "n1", "Hola!", "paola"),
        "PATCH",
        "/procesos/p1/notas/n1",
        { texto: "Hola!" },
      ],
      [() => api.marcarEntregado("p1", "Carlos"), "POST", "/procesos/p1/entregar", undefined],
      [
        () => api.quitarArchivoProceso("paola", "p1", "a1"),
        "DELETE",
        "/procesos/p1/archivos/a1",
        undefined,
      ],
      [
        () =>
          api.guardarTarjetaSat(
            "paola",
            "p1",
            {
              nombre: "María",
              nit: "123-K",
              contrasenaAgencia: "a",
              correo: "m@x.com",
              contrasenaCorreo: "b",
            },
            "Paola",
          ),
        "POST",
        "/procesos/p1/tarjeta",
        {
          nombre: "María",
          nit: "123-K",
          contrasenaAgencia: "a",
          correo: "m@x.com",
          contrasenaCorreo: "b",
        },
      ],
      [() => api.borrarTarjetaSat("paola", "p1"), "DELETE", "/procesos/p1/tarjeta", undefined],
      [() => api.obtenerHistorial("oscar"), "GET", "/historial", undefined],
      [() => api.vaciarHistorial("oscar"), "POST", "/historial/vaciar", undefined],
      [() => api.obtenerTramites(), "GET", "/tramites", undefined],
      [() => api.obtenerTramitesAdmin("paola"), "GET", "/tramites/admin", undefined],
      [
        () =>
          api.crearTramite("paola", {
            moduloId: "m1",
            nombre: "NIT",
            requisitos: [],
            precio: { tipo: "fijo" as const, monto: 80 },
            tarjetaSat: false,
          }),
        "POST",
        "/tramites",
        {
          moduloId: "m1",
          nombre: "NIT",
          requisitos: [],
          precio: { tipo: "fijo" as const, monto: 80 },
          tarjetaSat: false,
        },
      ],
      [
        () =>
          api.editarTramite(
            "paola",
            "t1",
            {
              moduloId: "m1",
              nombre: "NIT",
              requisitos: [],
              precio: { tipo: "fijo" as const, monto: 80 },
              tarjetaSat: false,
            },
            "Paola",
          ),
        "PATCH",
        "/tramites/t1",
        {
          moduloId: "m1",
          nombre: "NIT",
          requisitos: [],
          precio: { tipo: "fijo" as const, monto: 80 },
          tarjetaSat: false,
        },
      ],
      [
        () => api.cambiarActivoTramite("paola", "t1", false),
        "POST",
        "/tramites/t1/activo",
        { activo: false },
      ],
      [
        () => api.crearModuloTramite("paola", "IGSS"),
        "POST",
        "/tramites/modulos",
        { nombre: "IGSS" },
      ],
      [
        () => api.renombrarModuloTramite("paola", "m1", "IGSS"),
        "PATCH",
        "/tramites/modulos/m1",
        { nombre: "IGSS" },
      ],
      [
        () => api.moverModuloTramite("paola", "m1", "izquierda"),
        "PATCH",
        "/tramites/modulos/m1",
        { mover: "izquierda" },
      ],
      [() => api.eliminarModuloTramite("paola", "m1"), "DELETE", "/tramites/modulos/m1", undefined],
      [() => api.obtenerServicios("empleado"), "GET", "/servicios", undefined],
      [() => servicios.obtenerServiciosAdmin("oscar"), "GET", "/servicios/admin", undefined],
      [
        () =>
          servicios.crearServicio("oscar", {
            nombre: "Office",
            icono: "key-round" as const,
            precio: { tipo: "pendiente" as const },
            opciones: [],
          }),
        "POST",
        "/servicios",
        {
          nombre: "Office",
          icono: "key-round" as const,
          precio: { tipo: "pendiente" as const },
          opciones: [],
        },
      ],
      [
        () =>
          servicios.editarServicio(
            "oscar",
            "s1",
            {
              nombre: "Office",
              icono: "key-round" as const,
              precio: { tipo: "pendiente" as const },
              opciones: [],
            },
            "Oscar",
          ),
        "PATCH",
        "/servicios/s1",
        {
          nombre: "Office",
          icono: "key-round" as const,
          precio: { tipo: "pendiente" as const },
          opciones: [],
        },
      ],
      [
        () => servicios.cambiarActivoServicio("oscar", "s1", true),
        "POST",
        "/servicios/s1/activo",
        { activo: true },
      ],
      [() => api.obtenerCuenta("paola", "c1"), "GET", "/cuentas/c1", undefined],
      [() => api.obtenerResumenPendientes("paola"), "GET", "/cuentas/resumen", undefined],
      [
        () => api.crearCuenta({ nombre: "Escuela", grupo: "organizacion" }),
        "POST",
        "/cuentas",
        { nombre: "Escuela", grupo: "organizacion" },
      ],
      [
        () => api.editarCuenta("c1", { nombre: "Escuela", grupo: "organizacion" }),
        "PATCH",
        "/cuentas/c1",
        { nombre: "Escuela", grupo: "organizacion" },
      ],
      [
        () => api.agregarCargo("c1", { tipo: "producto", productoId: "p1", cantidad: 2 }, "Carlos"),
        "POST",
        "/cuentas/c1/cargos",
        { tipo: "producto", productoId: "p1", cantidad: 2 },
      ],
      [
        () => api.editarCargo("c1", "k1", { tipo: "producto", cantidad: 3 }, "Carlos"),
        "PATCH",
        "/cuentas/c1/cargos/k1",
        { tipo: "producto", cantidad: 3 },
      ],
      [
        () => api.registrarAbono("c1", 10, "Dejó la mamá", "Carlos"),
        "POST",
        "/cuentas/c1/abonos",
        { monto: 10, nota: "Dejó la mamá" },
      ],
      [
        () => api.pagarCargos("c1", ["k1"], undefined, "Carlos"),
        "POST",
        "/cuentas/c1/pagar-cargos",
        { cargoIds: ["k1"] },
      ],
    ];
    for (const [llamar, metodo, ruta, cuerpo] of casos) {
      fetchSimulado.mockResolvedValueOnce(json({}));
      await llamar();
      const { url, init } = ultimaLlamada();
      expect(url, ruta).toBe(`http://backend:8080/api/v1${ruta}`);
      expect(init.method ?? "GET").toBe(metodo);
      expect(init.body === undefined ? undefined : JSON.parse(String(init.body))).toEqual(cuerpo);
    }
  });

  it("la entrada de trámite y los archivos para entregar van como multipart", async () => {
    const api = await import("./api");
    const pdf = { nombre: "dpi.pdf", datos: new Uint8Array([0x25, 0x50, 0x44, 0x46]) };
    const datos = {
      cliente: { nombre: "María" },
      tramiteId: "t1",
      documentos: [],
      pago: { estado: "pendiente" as const },
    };
    fetchSimulado.mockResolvedValueOnce(json({ id: "e1" }, 201));
    await api.crearEntradaTramite(datos, "Carlos", [pdf]);
    let { url, init } = ultimaLlamada();
    expect(url).toBe("http://backend:8080/api/v1/entradas/tramite");
    let form = init.body as FormData;
    expect(JSON.parse(await (form.get("datos") as Blob).text())).toEqual(datos);
    expect((form.get("archivos") as File).name).toBe("dpi.pdf");

    fetchSimulado.mockResolvedValueOnce(json([], 201));
    await api.subirArchivosProceso("paola", "p1", [pdf, { ...pdf, nombre: "otro.pdf" }], "Paola");
    ({ url, init } = ultimaLlamada());
    expect(url).toBe("http://backend:8080/api/v1/procesos/p1/archivos");
    form = init.body as FormData;
    expect(form.has("datos")).toBe(false);
    expect(form.getAll("archivos")).toHaveLength(2);
  });

  it("un pedido que no existe es null y cerrar devuelve solo el estado", async () => {
    const api = await import("./api");
    fetchSimulado.mockResolvedValueOnce(json({ message: "Ese pedido ya no existe" }, 404));
    expect(await api.obtenerPedido("paola", "nada")).toBeNull();
    fetchSimulado.mockResolvedValueOnce(json({ message: "No hay ninguna venta" }, 404));
    expect(await api.buscarVentaParaDevolucion("999")).toBeNull();
    fetchSimulado.mockResolvedValueOnce(json({ message: "Ese cliente ya no existe" }, 404));
    expect(await api.obtenerCuenta("empleado", "nada")).toBeNull();
    fetchSimulado.mockResolvedValueOnce(
      new Response(new Uint8Array([0x25, 0x50, 0x44, 0x46]), {
        headers: {
          "content-type": "application/pdf",
          "x-nombre-archivo": "NIT%20de%20Mar%C3%ADa.pdf",
        },
      }),
    );
    const bajado = await api.obtenerArchivo("paola", "a1");
    expect(bajado.meta).toEqual({
      id: "a1",
      nombre: "NIT de María.pdf",
      tipo: "application/pdf",
      tamano: 4,
    });
    fetchSimulado.mockResolvedValueOnce(json({ estado: "cancelado" }));
    expect(await api.cerrarPedido("paola", "d1")).toBe("cancelado");
  });

  it("sugerir código devuelve solo el código", async () => {
    const api = await import("./api");
    fetchSimulado.mockResolvedValueOnce(json({ codigo: "LIB-0071" }));
    expect(await api.sugerirCodigo("paola", "libreria")).toBe("LIB-0071");
    expect(ultimaLlamada().url).toBe(
      "http://backend:8080/api/v1/productos/sugerir-codigo?categoria=libreria",
    );
  });

  it("crear y editar mandan un formulario multipart con los datos y la foto", async () => {
    const api = await import("./api");
    fetchSimulado.mockResolvedValueOnce(json({ id: "nuevo" }, 201));
    const foto = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
    expect(await api.crearProducto("paola", datosProducto, foto, true)).toEqual({ id: "nuevo" });
    let { url, init } = ultimaLlamada();
    expect(url).toBe("http://backend:8080/api/v1/productos?confirmado=1");
    const form = init.body as FormData;
    expect(JSON.parse(await (form.get("datos") as Blob).text())).toEqual(datosProducto);
    expect((form.get("datos") as Blob).type).toBe("application/json");
    expect(new Uint8Array(await (form.get("foto") as Blob).arrayBuffer())).toEqual(foto);

    fetchSimulado.mockResolvedValueOnce(json({ id: "p1" }));
    await api.editarProducto("paola", "p1", datosProducto, null);
    ({ url, init } = ultimaLlamada());
    expect(url).toBe("http://backend:8080/api/v1/productos/p1");
    expect(init.method).toBe("PATCH");
    expect((init.body as FormData).get("quitarFoto")).toBe("1");
    expect((init.body as FormData).get("foto")).toBeNull();
  });

  it("el 409 de nombres parecidos se vuelve el mismo error que en los datos de prueba", async () => {
    const api = await import("./api");
    const { ProductoParecidoError } = await import("./errores");
    const parecidos = [
      { id: "p9", codigo: "LIB-0009", nombre: "Cuaderno", activo: true, igual: true },
    ];
    fetchSimulado.mockResolvedValueOnce(
      json({ code: "NOMBRE_PARECIDO", message: "Ya existe…", parecidos }, 409),
    );
    const error = await api.crearProducto("paola", datosProducto).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ProductoParecidoError);
    expect((error as InstanceType<typeof ProductoParecidoError>).parecidos).toEqual(parecidos);

    fetchSimulado.mockResolvedValueOnce(
      json({ code: "CODIGO_REPETIDO", message: "El código ya es de…" }, 409),
    );
    await expect(api.editarProducto("paola", "p1", datosProducto)).rejects.toMatchObject({
      status: 409,
      message: "El código ya es de…",
    });
  });

  it("el detalle de un proveedor que no existe es null", async () => {
    const api = await import("./api");
    fetchSimulado.mockResolvedValueOnce(
      json({ code: "NOT_FOUND", message: "Ese proveedor ya no existe" }, 404),
    );
    expect(await api.obtenerDetalleProveedor("paola", "v9")).toBeNull();
    fetchSimulado.mockResolvedValueOnce(json({ proveedor: { id: "v1" } }));
    expect(await api.obtenerDetalleProveedor("paola", "v1")).toEqual({ proveedor: { id: "v1" } });
    fetchSimulado.mockResolvedValueOnce(json({}, 500));
    await expect(api.obtenerDetalleProveedor("paola", "v1")).rejects.toMatchObject({ status: 500 });
  });

  it("la foto llega con sus bytes y su tipo", async () => {
    const api = await import("./api");
    const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0x01]);
    fetchSimulado.mockResolvedValueOnce(
      new Response(bytes, { status: 200, headers: { "Content-Type": "image/jpeg" } }),
    );
    const foto = await api.obtenerImagen("i1");
    expect(foto.tipo).toBe("image/jpeg");
    expect(foto.datos).toEqual(bytes);
    expect(ultimaLlamada().url).toBe("http://backend:8080/api/v1/imagenes/i1");
  });
});

describe("clientes frecuentes contra el backend", () => {
  beforeEach(() => vi.stubEnv("USE_MOCKS", "false"));

  it("cada función llama a su ruta con el método y el cuerpo correctos", async () => {
    const c = await import("./api-clientes");
    const contrasena = { servicio: "Gmail", usuario: "ana", contrasena: "Clave.1" };
    const casos: [() => Promise<unknown>, string, string, unknown][] = [
      [() => c.obtenerClientes("paola"), "GET", "/clientes", undefined],
      [() => c.obtenerClientes("paola", " 1588 "), "GET", "/clientes?q=1588", undefined],
      [() => c.obtenerFichaCliente("paola", "c1"), "GET", "/clientes/c1", undefined],
      [() => c.crearCliente("paola", { nombre: "Ana" }), "POST", "/clientes", { nombre: "Ana" }],
      [
        () => c.renombrarCliente("paola", "c1", { nombre: "Ana R" }),
        "PATCH",
        "/clientes/c1",
        { nombre: "Ana R" },
      ],
      [
        () => c.cambiarActivoCliente("paola", "c1", false),
        "POST",
        "/clientes/c1/activo",
        { activo: false },
      ],
      [
        () => c.agregarDato("paola", "c1", { nombre: "DPI", valor: "1588 25684 1306" }),
        "POST",
        "/clientes/c1/datos",
        { nombre: "DPI", valor: "1588 25684 1306" },
      ],
      [
        () => c.editarDato("paola", "c1", "d1", { nombre: "NIT", valor: "CF" }),
        "PATCH",
        "/clientes/c1/datos/d1",
        { nombre: "NIT", valor: "CF" },
      ],
      [() => c.quitarDato("paola", "c1", "d1"), "DELETE", "/clientes/c1/datos/d1", undefined],
      [
        () => c.agregarContrasena("paola", "c1", contrasena),
        "POST",
        "/clientes/c1/contrasenas",
        contrasena,
      ],
      [() => c.verContrasena("paola", "c1", "k1"), "GET", "/clientes/c1/contrasenas/k1", undefined],
      [
        () => c.editarContrasena("paola", "c1", "k1", { servicio: "Gmail" }),
        "PATCH",
        "/clientes/c1/contrasenas/k1",
        { servicio: "Gmail" },
      ],
      [
        () => c.quitarContrasena("paola", "c1", "k1"),
        "DELETE",
        "/clientes/c1/contrasenas/k1",
        undefined,
      ],
      [
        () => c.quitarArchivoCliente("paola", "c1", "a1"),
        "DELETE",
        "/clientes/c1/archivos/a1",
        undefined,
      ],
      [
        () => c.agregarNotaCliente("paola", "c1", "Hola"),
        "POST",
        "/clientes/c1/notas",
        { texto: "Hola" },
      ],
      [
        () => c.editarNotaCliente("paola", "c1", "n1", "Hola!"),
        "PATCH",
        "/clientes/c1/notas/n1",
        { texto: "Hola!" },
      ],
      [
        () => c.quitarNotaCliente("paola", "c1", "n1"),
        "DELETE",
        "/clientes/c1/notas/n1",
        undefined,
      ],
    ];
    for (const [llamar, metodo, ruta, cuerpo] of casos) {
      fetchSimulado.mockResolvedValueOnce(json({ contrasena: "Clave.1" }));
      await llamar();
      const { url, init } = ultimaLlamada();
      expect(url, ruta).toBe(`http://backend:8080/api/v1${ruta}`);
      expect(init.method ?? "GET").toBe(metodo);
      expect(init.body === undefined ? undefined : JSON.parse(String(init.body))).toEqual(cuerpo);
    }
  });

  it("mostrar devuelve solo la contraseña, la ficha que no existe es null y los archivos van en multipart", async () => {
    const c = await import("./api-clientes");
    fetchSimulado.mockResolvedValueOnce(json({ contrasena: "Sat#2026" }));
    expect(await c.verContrasena("paola", "c1", "k1")).toBe("Sat#2026");
    fetchSimulado.mockResolvedValueOnce(json({ message: "Ese cliente no existe" }, 404));
    expect(await c.obtenerFichaCliente("paola", "nada")).toBeNull();
    fetchSimulado.mockResolvedValueOnce(json({}, 500));
    await expect(c.obtenerFichaCliente("paola", "c1")).rejects.toMatchObject({ status: 500 });

    const pdf = { nombre: "dpi.pdf", datos: new Uint8Array([0x25, 0x50, 0x44, 0x46]) };
    fetchSimulado.mockResolvedValueOnce(json([{ id: "a1" }], 201));
    expect(await c.subirArchivosCliente("paola", "c1", [pdf])).toEqual([{ id: "a1" }]);
    const { url, init } = ultimaLlamada();
    expect(url).toBe("http://backend:8080/api/v1/clientes/c1/archivos");
    expect(((init.body as FormData).get("archivos") as File).name).toBe("dpi.pdf");
  });
});

describe("comentarios, block de notas y recordatorios contra el backend", () => {
  beforeEach(() => vi.stubEnv("USE_MOCKS", "false"));

  it("cada función llama a su ruta con el método y el cuerpo correctos", async () => {
    const c = await import("./api-comentarios");
    const r = await import("./api-recordatorios");
    const nota = { titulo: "Pedidos", contenido: "Folders" };
    const datos = {
      titulo: "Pagar luz",
      nota: undefined,
      clienteId: undefined,
      fecha: "2026-12-10",
      hora: "08:00",
      repetir: { unidad: "meses" as const, cada: 1 },
      insistirHoras: 24,
    };
    const casos: [() => Promise<unknown>, string, string, unknown][] = [
      [
        () =>
          c.enviarComentario("empleado", "carlos", "Carlos", { para: "paola", mensaje: "Hola" }),
        "POST",
        "/comentarios",
        { para: "paola", mensaje: "Hola" },
      ],
      [() => c.obtenerEnviados("empleado", "carlos"), "GET", "/comentarios/enviados", undefined],
      [() => c.obtenerBandejaComentarios("paola"), "GET", "/comentarios", undefined],
      [() => c.marcarComentariosVistos("paola"), "POST", "/comentarios/vistos", undefined],
      [() => c.marcarEntendido("paola", "m1"), "POST", "/comentarios/m1/entendido", undefined],
      [() => c.obtenerNotas("oscar"), "GET", "/notas", undefined],
      [() => c.obtenerNotas("oscar", " china "), "GET", "/notas?q=china", undefined],
      [() => c.crearNota("oscar", nota), "POST", "/notas", nota],
      [() => c.editarNota("oscar", "n1", nota), "PATCH", "/notas/n1", nota],
      [() => c.borrarNota("oscar", "n1"), "DELETE", "/notas/n1", undefined],
      [() => r.obtenerRecordatorios("paola"), "GET", "/recordatorios", undefined],
      [() => r.crearRecordatorio("paola", datos), "POST", "/recordatorios", datos],
      [() => r.editarRecordatorio("paola", "r1", datos), "PATCH", "/recordatorios/r1", datos],
      [() => r.hechoRecordatorio("paola", "r1"), "POST", "/recordatorios/r1/hecho", undefined],
      [
        () => r.posponerRecordatorio("paola", "r1", { opcion: "1h" }),
        "POST",
        "/recordatorios/r1/posponer",
        { opcion: "1h" },
      ],
      [
        () => r.terminarRecordatorio("paola", "r1"),
        "POST",
        "/recordatorios/r1/terminar",
        undefined,
      ],
      [() => r.eliminarRecordatorio("paola", "r1"), "DELETE", "/recordatorios/r1", undefined],
      [() => r.vaciarRecordatoriosTerminados("paola"), "POST", "/recordatorios/vaciar", undefined],
    ];
    for (const [llamar, metodo, ruta, cuerpo] of casos) {
      fetchSimulado.mockResolvedValueOnce(json({ marcados: 0, quitados: 0 }));
      await llamar();
      const { url, init } = ultimaLlamada();
      expect(url, ruta).toBe(`http://backend:8080/api/v1${ruta}`);
      expect(init.method ?? "GET").toBe(metodo);
      expect(init.body === undefined ? undefined : JSON.parse(String(init.body))).toEqual(cuerpo);
    }
  });

  it("vistos y vaciar devuelven el número; los clientes para ligar son los activos de Paola", async () => {
    const c = await import("./api-comentarios");
    const r = await import("./api-recordatorios");
    fetchSimulado.mockResolvedValueOnce(json({ marcados: 2 }));
    expect(await c.marcarComentariosVistos("paola")).toBe(2);
    fetchSimulado.mockResolvedValueOnce(json({ quitados: 3 }));
    expect(await r.vaciarRecordatoriosTerminados("oscar")).toBe(3);

    fetchSimulado.mockResolvedValueOnce(
      json([
        { id: "c1", nombre: "Ana", activo: true },
        { id: "c2", nombre: "Comité", activo: false },
      ]),
    );
    expect(await r.clientesParaRecordatorio("paola")).toEqual([{ id: "c1", nombre: "Ana" }]);
    expect(ultimaLlamada().url).toBe("http://backend:8080/api/v1/clientes");
    fetchSimulado.mockClear();
    expect(await r.clientesParaRecordatorio("oscar")).toEqual([]);
    expect(fetchSimulado).not.toHaveBeenCalled();
  });
});

describe("notificaciones, contadores y dashboards contra el backend", () => {
  beforeEach(() => vi.stubEnv("USE_MOCKS", "false"));

  it("cada función llama a su ruta con el método y el cuerpo correctos", async () => {
    const n = await import("./notificaciones");
    const d = await import("./api-dashboard");
    const api = await import("./api");
    const casos: [() => Promise<unknown>, string, string, unknown][] = [
      [() => n.listarNotificaciones("paola", "paola"), "GET", "/notificaciones", undefined],
      [() => n.todasLasNotificaciones("paola", "paola"), "GET", "/notificaciones/todas", undefined],
      [
        () => n.marcarNotificacionesLeidas("paola", "paola", ["a", "b"]),
        "POST",
        "/notificaciones/leidas",
        { ids: ["a", "b"] },
      ],
      [
        () => n.marcarNotificacionesLeidas("paola", "paola", "todas"),
        "POST",
        "/notificaciones/leidas",
        { todas: true },
      ],
      [
        () => n.eliminarNotificaciones("oscar", "oscar", ["a"]),
        "POST",
        "/notificaciones/eliminar",
        { ids: ["a"] },
      ],
      [
        () => n.eliminarNotificaciones("oscar", "oscar", "leidas"),
        "POST",
        "/notificaciones/eliminar",
        { todas: true },
      ],
      [() => d.obtenerDashboard("paola"), "GET", "/dashboard", undefined],
      [
        () => d.obtenerDashboard("oscar", "2026-12-01"),
        "GET",
        "/dashboard?dia=2026-12-01",
        undefined,
      ],
      [() => api.obtenerContadores("empleado", "carlos"), "GET", "/contadores", undefined],
      [() => api.obtenerResumenEmpleado("carlos"), "GET", "/dashboard/empleado", undefined],
    ];
    for (const [llamar, metodo, ruta, cuerpo] of casos) {
      fetchSimulado.mockResolvedValueOnce(json({ eliminadas: 1 }));
      await llamar();
      const { url, init } = ultimaLlamada();
      expect(url, ruta).toBe(`http://backend:8080/api/v1${ruta}`);
      expect(init.method ?? "GET").toBe(metodo);
      expect(init.body === undefined ? undefined : JSON.parse(String(init.body))).toEqual(cuerpo);
    }
  });

  it("eliminar devuelve cuántas se quitaron y la campanita llega tal cual", async () => {
    const n = await import("./notificaciones");
    fetchSimulado.mockResolvedValueOnce(json({ eliminadas: 3 }));
    expect(await n.eliminarNotificaciones("paola", "paola", "leidas")).toBe(3);
    fetchSimulado.mockResolvedValueOnce(json({ lista: [], sinLeer: 0, total: 0 }));
    expect(await n.listarNotificaciones("paola", "paola")).toEqual({
      lista: [],
      sinLeer: 0,
      total: 0,
    });
  });
});

describe("reportes y gastos contra el backend", () => {
  beforeEach(() => vi.stubEnv("USE_MOCKS", "false"));

  it("cada función llama a su ruta con el método y el cuerpo correctos", async () => {
    const r = await import("./api-reportes");
    const gasto = { mes: "2026-11", nombre: "Luz", monto: 250, fijo: true };
    const adelanto = { mes: "2026-11", dia: "2026-11-10", monto: 100, deCaja: true };
    const casos: [() => Promise<unknown>, string, string, unknown][] = [
      [() => r.obtenerReporte("paola", "2026-11"), "GET", "/reportes/2026-11", undefined],
      [() => r.agregarGasto("paola", gasto), "POST", "/gastos", gasto],
      [() => r.editarGasto("oscar", "fijo-luz", gasto), "PATCH", "/gastos/fijo-luz", gasto],
      [
        () => r.quitarGasto("oscar", "g1", "2026-11"),
        "DELETE",
        "/gastos/g1?mes=2026-11",
        undefined,
      ],
      [
        () => r.agregarAdelanto("paola", "Paola", "g1", adelanto),
        "POST",
        "/gastos/g1/adelantos",
        adelanto,
      ],
      [
        () => r.quitarAdelanto("paola", "g1", "a1", "2026-11"),
        "DELETE",
        "/gastos/g1/adelantos/a1?mes=2026-11",
        undefined,
      ],
    ];
    for (const [llamar, metodo, ruta, cuerpo] of casos) {
      fetchSimulado.mockResolvedValueOnce(json({ dueno: "paola" }));
      await llamar();
      const { url, init } = ultimaLlamada();
      expect(url, ruta).toBe(`http://backend:8080/api/v1${ruta}`);
      expect(init.method ?? "GET").toBe(metodo);
      expect(init.body === undefined ? undefined : JSON.parse(String(init.body))).toEqual(cuerpo);
    }
  });
});

describe("cuadre de caja contra el backend", () => {
  beforeEach(() => vi.stubEnv("USE_MOCKS", "false"));

  it("cada función llama a su ruta con el método y el cuerpo correctos", async () => {
    const c = await import("./api-caja");
    const cuadre = { fondo: 100, contado: 500, transferencias: 0, aperturaManana: 150 };
    const tramite = {
      nombre: "RTU",
      monto: 50,
      modo: "entregado" as const,
      medio: "caja" as const,
    };
    const casos: [() => Promise<unknown>, string, string, unknown][] = [
      [() => c.obtenerDiaCaja("paola", "2026-12-01"), "GET", "/caja/dias/2026-12-01", undefined],
      [() => c.obtenerMesCaja("paola", "2026-12"), "GET", "/caja/meses/2026-12", undefined],
      [() => c.crearTramitePaola("paola", "Paola", tramite), "POST", "/tramites-de-paola", tramite],
      [
        () => c.quitarTramitePaola("paola", "Paola", "t1"),
        "DELETE",
        "/tramites-de-paola/t1",
        undefined,
      ],
      [
        () => c.cuadrarCaja("paola", "Paola", "2026-12-01", cuadre),
        "POST",
        "/caja/dias/2026-12-01/cuadre",
        { fondo: 100, contado: 500, transferencias: 0, aperturaManana: 150 },
      ],
    ];
    for (const [llamar, metodo, ruta, cuerpo] of casos) {
      fetchSimulado.mockResolvedValueOnce(json({ dia: "2026-12-01" }));
      await llamar();
      const { url, init } = ultimaLlamada();
      expect(url, ruta).toBe(`http://backend:8080/api/v1${ruta}`);
      expect(init.method ?? "GET").toBe(metodo);
      expect(init.body === undefined ? undefined : JSON.parse(String(init.body))).toEqual(cuerpo);
    }
  });
});
