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

  test("tocar Confirmar dos veces no registra la venta dos veces", async ({ page }) => {
    await entrar(page, "empleado");
    const vender = (clave: string, cuerpo: unknown = venta) =>
      page.request.post("/api/ventas", {
        data: JSON.stringify(cuerpo),
        headers: { "Content-Type": "application/json", "Idempotency-Key": clave },
      });
    const clave = "e2e-doble-clic-0001";
    const [a, b] = await Promise.all([vender(clave), vender(clave)]);
    expect([a.status(), b.status()]).toEqual([200, 200]);
    const numero = (await a.json()).comprobante.numero as string;
    expect((await b.json()).comprobante.numero).toBe(numero);

    // La siguiente venta (otra clave) toma el número siguiente: solo hubo una.
    const otra = await vender("e2e-otra-venta-0002");
    expect((await otra.json()).comprobante.numero).toBe(
      String(Number(numero) + 1).padStart(6, "0"),
    );

    // La misma clave con otro carrito no se acepta; una clave rara tampoco.
    const cambiado = await vender(clave, {
      lineas: [{ ...venta.lineas[0], cantidad: 3 }],
    });
    expect(cambiado.status()).toBe(409);
    expect((await vender("<mala>")).status()).toBe(400);
  });
});
