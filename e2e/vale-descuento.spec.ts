import { entrar, expect, pedir, test } from "./ayuda";

const dosCuadernos = [
  { productoId: "p-lib-0050", tipo: "venta", presentacion: "unidad", cantidad: 2 },
];

test.describe("Vale de descuento", () => {
  test("el empleado aplica un vale autorizado; si deja pérdida, no se puede", async ({ page }) => {
    await entrar(page, "empleado");
    await page.goto("/empleado/productos/libreria");
    await page.getByRole("button", { name: "Agregar Cuaderno universitario" }).click();
    const d = page.getByRole("dialog");
    await d.getByRole("textbox", { name: "Cantidad" }).fill("2");
    await d.getByRole("button", { name: "Agregar al carrito" }).click();

    const carrito = page.getByRole("complementary", { name: "Carrito" });
    await carrito.getByRole("button", { name: "Confirmar venta" }).click();
    const revision = page.getByRole("dialog", { name: "Revisa la venta" });
    await revision.getByRole("button", { name: "Agregar vale de descuento" }).click();

    // Faltan datos: quién autorizó y el motivo.
    await revision.getByLabel("Monto del descuento").fill("15");
    await revision.getByRole("button", { name: "Aplicar descuento" }).click();
    await expect(revision.getByText("Elige quién autorizó el descuento")).toBeVisible();
    await revision.getByLabel("¿Quién autorizó?").selectOption("Paola");
    await revision.getByLabel("Motivo de la autorización").fill("Cliente frecuente");

    // Q 15 sobre Q 30 deja la venta en pérdida: no se deja y no dice costos.
    await revision.getByRole("button", { name: "Aplicar descuento" }).click();
    const aviso = revision.getByRole("alert");
    await expect(aviso).toHaveText(/no es factible para la empresa/);
    await expect(aviso).not.toContainText(/costo|ganancia/i);

    await revision.getByLabel("Monto del descuento").fill("5");
    await revision.getByRole("button", { name: "Aplicar descuento" }).click();
    await expect(revision.getByText("Vale de descuento: - Q 5.00")).toBeVisible();
    await expect(revision.getByText("Autorizó Paola · Cliente frecuente")).toBeVisible();
    await revision.getByRole("button", { name: "Confirmar venta · Q 25.00" }).click();

    const comprobante = page.getByRole("dialog", { name: "Comprobante de venta" });
    await expect(comprobante.getByText("Vale de descuento")).toBeVisible();
    await expect(comprobante.getByText("Q 30.00").last()).toBeVisible();
    await expect(comprobante.getByText("Q 25.00").last()).toBeVisible();
    // Quién autorizó es interno: no sale en el ticket del cliente.
    await expect(comprobante.getByText("Cliente frecuente")).toHaveCount(0);
  });

  test("el servidor revisa el tope y solo el empleado registra vales", async ({ page }) => {
    await entrar(page, "empleado");
    let r = await pedir(page, "POST", "/api/ventas/vale", { lineas: dosCuadernos, monto: 5 });
    expect(await r.json()).toEqual({ subtotal: 30, descuento: 5, total: 25 });
    r = await pedir(page, "POST", "/api/ventas/vale", { lineas: dosCuadernos, monto: 12 });
    expect(r.status()).toBe(409);
    expect(JSON.stringify(await r.json())).not.toMatch(/costo|ganancia|19/i);
    // Aunque se salte la pantalla, la venta con vale en pérdida no se registra.
    r = await pedir(page, "POST", "/api/ventas", {
      lineas: dosCuadernos,
      vale: { monto: 12, autorizo: "Oscar", motivo: "Prueba" },
    });
    expect(r.status()).toBe(409);
    r = await pedir(page, "POST", "/api/ventas", {
      lineas: dosCuadernos,
      vale: { monto: 3, autorizo: "Oscar", motivo: "Compra grande" },
    });
    expect((await r.json()).comprobante).toMatchObject({ total: 27, subtotal: 30 });

    await page.goto("/api/auth/salir");
    await entrar(page, "paola");
    r = await pedir(page, "POST", "/api/ventas/vale", { lineas: dosCuadernos, monto: 5 });
    expect(r.status()).toBe(403);

    // En el reporte de Paola sale el vale y quién lo autorizó.
    await page.goto("/paola/reportes");
    const lista = page.getByRole("list", { name: "Vales de descuento" });
    await expect(lista.getByText("Autorizó Oscar · Compra grande")).toBeVisible();
    await expect(lista.getByText("Q 3.00")).toBeVisible();
  });
});
