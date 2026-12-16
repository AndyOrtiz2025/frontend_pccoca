import { entrar, expect, pedir, test } from "./ayuda";

test.describe("Reportes mensuales", () => {
  test("Paola anota gastos, la ganancia neta cambia y descarga el PDF", async ({ page }) => {
    await entrar(page, "paola");
    await page.goto("/paola/reportes");
    const neta = page
      .getByText("Ganancia neta", { exact: true })
      .first()
      .locator("..")
      .locator("..");
    const antes = await neta.innerText();

    await page.getByRole("button", { name: "Editar Alquiler" }).click();
    let d = page.getByRole("dialog");
    await d.getByLabel("Monto (Q)").fill("1500");
    await d.getByRole("button", { name: "Guardar" }).click();
    const gastos = page.getByRole("list", { name: "Gastos" });
    await expect(gastos).toContainText("Q 1,500.00");

    await page.getByRole("button", { name: "Agregar gasto" }).click();
    d = page.getByRole("dialog");
    await d.getByLabel("¿Qué gasto es?").fill("Reparación de la puerta");
    await d.getByLabel("Monto (Q)").fill("250");
    await d.getByRole("button", { name: "Guardar" }).click();
    await expect(gastos).toContainText("Reparación de la puerta");
    await expect(gastos).toContainText("Imprevisto");
    await expect(neta).not.toHaveText(antes);

    await page.getByRole("button", { name: "Quitar Reparación de la puerta" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Quitar" }).click();
    await expect(gastos).not.toContainText("Reparación de la puerta");

    // Ventas por línea de Paola, sin Tecnología.
    const ventas = page.getByRole("group", { name: "Ventas por línea" });
    await expect(ventas).toContainText("Librería");
    await expect(ventas).toContainText("Trámites");
    await expect(ventas).not.toContainText("Tecnología");
    await expect(page.getByRole("heading", { name: "Ventas por empleado" })).toBeVisible();

    const descarga = page.waitForEvent("download");
    await page.getByRole("button", { name: "Descargar PDF del mes" }).click();
    expect((await descarga).suggestedFilename()).toMatch(/^reporte-paola-\d{4}-\d{2}\.pdf$/);

    // Meses anteriores.
    const select = page.getByLabel("Mes");
    const opciones = await select.locator("option").allTextContents();
    expect(opciones).toHaveLength(12);
    await select.selectOption({ index: 1 });
    await page.waitForURL(/\?mes=\d{4}-\d{2}/);
    await expect(page.getByRole("list", { name: "Gastos" })).not.toContainText("Q 1,500.00");
  });

  test("Oscar ve su reporte de Tecnología y servicios", async ({ page }) => {
    await entrar(page, "oscar");
    await page
      .getByRole("navigation", { name: "Menú principal" })
      .getByRole("link", { name: "Reportes mensuales" })
      .click();
    const ventas = page.getByRole("group", { name: "Ventas por línea" });
    await expect(ventas).toContainText("Tecnología");
    await expect(ventas).toContainText("Servicios técnicos");
    await expect(ventas).not.toContainText("Librería");
  });

  test("el empleado no ve reportes ni anota gastos", async ({ page }) => {
    await entrar(page, "empleado");
    const r = await pedir(page, "POST", "/api/gastos", { mes: "2026-11", nombre: "Luz", monto: 1 });
    expect(r.status()).toBe(403);
    await page.goto("/paola/reportes");
    await expect(page).not.toHaveURL(/\/paola\/reportes/);
  });
});
