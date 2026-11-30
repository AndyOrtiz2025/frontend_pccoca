import { entrar, expect, pedir, test } from "./ayuda";

const venta = {
  lineas: [{ productoId: "p-lib-0050", tipo: "venta", presentacion: "unidad", cantidad: 1 }],
};

test.describe("Seguridad de la API", () => {
  test("una página de otro sitio no puede registrar nada con la sesión del empleado", async ({
    page,
  }) => {
    await entrar(page, "empleado");
    const ajena = await page.request.post("/api/ventas", {
      data: JSON.stringify(venta),
      headers: { "Content-Type": "application/json", Origin: "https://sitio-malo.com" },
    });
    expect(ajena.status()).toBe(403);
    expect(await ajena.json()).toEqual({ error: "Origen no permitido" });

    // Desde la propia app sí, y el número muestra que la bloqueada no registró nada.
    const propia = await page.request.post("/api/ventas", {
      data: JSON.stringify(venta),
      headers: { "Content-Type": "application/json", Origin: new URL(page.url()).origin },
    });
    expect(propia.status()).toBe(200);
    const primera = (await propia.json()).comprobante.numero as string;
    const otra = await pedir(page, "POST", "/api/ventas", venta);
    expect((await otra.json()).comprobante.numero).toBe(
      String(Number(primera) + 1).padStart(6, "0"),
    );

    // Leer no cambia nada: un GET desde otro origen no se bloquea aquí (lo cuida la sesión).
    const lectura = await page.request.get("/api/notificaciones", {
      headers: { Origin: "https://sitio-malo.com" },
    });
    expect(lectura.status()).toBe(200);
  });
});
