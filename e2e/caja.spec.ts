import { entrar, expect, hoyGuatemala, pedir, test } from "./ayuda";

test.describe("Cuadre de caja", () => {
  test("Paola anota externos, cuenta la caja y ve el resumen del mes", async ({ page }) => {
    await entrar(page, "paola");
    await page
      .getByRole("navigation", { name: "Menú principal" })
      .getByRole("link", { name: "Cuadre de caja" })
      .click();
    await expect(page.getByRole("group", { name: "Registrado en el sistema" })).toContainText(
      "Total registrado",
    );
    await expect(page.getByRole("heading", { name: "Por empleado" })).toBeVisible();

    // Lo que entró por fuera del sistema.
    await page.getByLabel("¿De qué fue?").fill("Impresiones");
    await page.getByLabel("Monto (Q)", { exact: true }).fill("25");
    await page.getByRole("button", { name: "Anotar movimiento" }).click();
    const externos = page.getByRole("list", { name: "Movimientos externos" });
    await expect(externos).toContainText("Impresiones");
    await expect(externos).toContainText("Q 25.00");

    // Contar: con transferencias y una diferencia.
    await page.getByLabel("Sencillo del fondo (Q)").fill("100");
    await page.getByRole("switch", { name: "¿Hubo pagos por transferencia hoy?" }).click();
    await page.getByLabel("Total que entró por transferencia (Q)").fill("10");
    await page.getByLabel("Efectivo contado (Q)").fill("1");
    await expect(
      page.getByRole("status").filter({ hasText: /Faltan|Sobran|Cuadra/ }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Guardar cuadre" }).click();
    await expect(page.getByText(/Cuadrado por Paola/)).toBeVisible();

    // El resumen del mes muestra el día cuadrado.
    await page.getByRole("link", { name: "Resumen del mes" }).click();
    await page.waitForURL(/\/paola\/caja\/mes/);
    const dias = page.getByRole("table", { name: "Días del mes" });
    await expect(dias).toBeVisible();
    await expect(page.getByRole("group", { name: "Totales del mes" })).toContainText(
      "Movimientos externos",
    );
    await expect(page.locator("#mes-caja")).toHaveValue(hoyGuatemala().slice(0, 7));
  });

  test("un adelanto de gasto que sale de la caja se descuenta en el cuadre", async ({ page }) => {
    await entrar(page, "paola");
    await page.goto("/paola/reportes");
    await page.getByRole("button", { name: "Editar Alquiler" }).click();
    let d = page.getByRole("dialog");
    await d.getByLabel("Monto (Q)").fill("1500");
    await d.getByRole("button", { name: "Guardar" }).click();
    await expect(page.getByRole("list", { name: "Gastos" })).toContainText("Q 1,500.00");

    await page.getByRole("button", { name: "Adelanto a Alquiler" }).click();
    d = page.getByRole("dialog");
    await d.getByLabel("Monto del adelanto (Q)").fill("500");
    await d.getByLabel(/El dinero salió de la caja/).check();
    await d.getByRole("button", { name: "Guardar" }).click();
    await expect(page.getByRole("list", { name: "Adelantos de Alquiler" })).toContainText(
      "salió de la caja",
    );
    await expect(page.getByText("quedan Q 1,000.00").first()).toBeVisible();

    await page.goto("/paola/caja");
    await expect(page.getByRole("list", { name: "Movimientos externos" })).toContainText(
      "Adelanto: Alquiler",
    );
  });

  test("solo Paola cuadra la caja", async ({ page }) => {
    await entrar(page, "oscar");
    const hoy = hoyGuatemala();
    const r = await pedir(page, "POST", `/api/caja/dias/${hoy}/cuadre`, { fondo: 0, contado: 0 });
    expect(r.status()).toBe(403);
    await page.goto("/paola/caja");
    await expect(page).not.toHaveURL(/\/paola\/caja/);
  });

  for (const perfil of ["paola", "oscar"] as const) {
    test(`el dashboard de ${perfil} muestra lo más vendido del mes`, async ({ page }) => {
      await entrar(page, perfil);
      await expect(page.getByRole("heading", { name: "Lo más vendido del mes" })).toBeVisible();
    });
  }
});
