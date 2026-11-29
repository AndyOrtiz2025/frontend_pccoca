import { entrar, expect, pedir, test } from "./ayuda";

test.describe("Tecnología de Oscar", () => {
  test("Oscar administra productos de Tecnología sin mayoreo", async ({ page }) => {
    await entrar(page, "oscar");
    await page.goto("/oscar/tecnologia");
    await expect(page.getByText("Memoria USB 32GB").first()).toBeVisible();
    await expect(page.getByText("Cuaderno universitario")).toHaveCount(0);
    await page.getByRole("button", { name: "Nuevo producto" }).click();
    const d = page.getByRole("dialog");
    await expect(d).toBeVisible();
    await expect(d.getByText(/mayoreo/i)).toHaveCount(0);
  });

  test("inventario: valor de la bodega, filtros y mermas", async ({ page }) => {
    await entrar(page, "oscar");
    await page.goto("/oscar/tecnologia/inventario");
    await expect(page.getByText("Valor a costo").first()).toBeVisible();
    const tabla = page.getByRole("table", { name: "Inventario" });
    await expect(tabla).toContainText("Memoria USB 32GB");
    await page.getByRole("tab", { name: /Agotados/ }).click();
    await expect(tabla).toContainText("Cargador tipo C");
    await expect(tabla).not.toContainText("Memoria USB 32GB");
    const descarga = page.waitForEvent("download");
    await page.getByRole("button", { name: "Exportar" }).click();
    expect((await descarga).suggestedFilename()).toMatch(/^inventario-oscar-/);
  });

  test("proveedores y pedidos de Tecnología", async ({ page }) => {
    await entrar(page, "oscar");
    await page.goto("/oscar/tecnologia/proveedores");
    const enlaces = page.getByRole("main").getByRole("link").filter({ hasNotText: /^$/ });
    await expect(enlaces.first()).toBeVisible();
    await enlaces.first().click();
    await page.waitForURL(/\/oscar\/tecnologia\/proveedores\/.+/);

    await page.goto("/oscar/tecnologia/pedidos");
    await page
      .getByRole("link", { name: "Nuevo pedido" })
      .or(page.getByRole("button", { name: "Nuevo pedido" }))
      .first()
      .click();
    await page.waitForURL("**/oscar/tecnologia/pedidos/nuevo");
  });

  test("Paola también tiene su inventario; el empleado no", async ({ page, browser }) => {
    await entrar(page, "paola");
    await page.goto("/paola/productos/inventario");
    const tabla = page.getByRole("table", { name: "Inventario" });
    await expect(tabla).toContainText("Cuaderno universitario");
    await expect(tabla).not.toContainText("Memoria USB 32GB");

    const e = await (await browser.newContext()).newPage();
    await entrar(e, "empleado");
    await e.goto("/oscar/tecnologia/inventario");
    await expect(e).not.toHaveURL(/\/oscar\//);
    expect((await pedir(e, "POST", "/api/pedidos", {})).status()).toBe(403);
    await e.context().close();
  });
});
