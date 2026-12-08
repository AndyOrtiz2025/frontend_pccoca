import { entrar, expect, pedir, test } from "./ayuda";

test.describe("Dashboards y notificaciones", () => {
  test("dashboard de Paola: números del día, stock bajo, resumen por empleado y otro día", async ({
    page,
  }) => {
    await entrar(page, "paola");
    await expect(page.getByRole("heading", { name: /, Paola$/ })).toBeVisible();
    await expect(page.getByText("Ventas de hoy")).toBeVisible();
    const revisar = page.getByRole("region", { name: "Para revisar" });
    await expect(revisar).toContainText("Pedidos por recibir");
    await expect(revisar).toContainText("Atrasados");
    await expect(revisar).toContainText("Por cobrar");
    await expect(page.getByRole("list", { name: "Stock bajo" })).toContainText("Regla 30 cm");
    const porEmpleado = page.getByRole("list", { name: "Ventas por empleado" });
    await expect(porEmpleado).toContainText("Carlos");
    await expect(porEmpleado).toContainText("Ana");

    await page.getByLabel("Día", { exact: true }).selectOption({ label: "Ayer" });
    await page.waitForURL(/\?dia=\d{4}-\d{2}-\d{2}/);
    await expect(page.getByRole("heading", { name: /Resumen del/ })).toBeVisible();
  });

  test("dashboard de Oscar: solo tecnología", async ({ page }) => {
    await entrar(page, "oscar");
    await expect(page.getByText("Servicios en proceso").first()).toBeVisible();
    await expect(page.getByText("Tecnología", { exact: false }).first()).toBeVisible();
    await expect(page.getByRole("list", { name: "Stock bajo" })).not.toContainText("Regla 30 cm");
    await expect(page.getByRole("region", { name: "Para revisar" })).not.toContainText(
      "Por cobrar",
    );
  });

  test("Paola marca un trámite como listo y a Carlos le llega el aviso", async ({
    page,
    browser,
  }) => {
    await entrar(page, "empleado");
    const campana = page.getByRole("button", { name: /^Notificaciones/ });
    const antes = Number((await campana.getAttribute("aria-label"))!.match(/(\d+) sin leer/)![1]);

    const pa = await (
      await browser.newContext({ viewport: { width: 1440, height: 900 } })
    ).newPage();
    await entrar(pa, "paola");
    expect((await pedir(pa, "POST", "/api/procesos/tp-2/estado", { estado: "listo" })).ok()).toBe(
      true,
    );
    await pa.context().close();

    await page.reload();
    await expect(campana).toHaveAttribute("aria-label", `Notificaciones, ${antes + 1} sin leer`);
    await campana.click();
    const lista = page.getByRole("list", { name: "Lista de notificaciones" });
    const aviso = lista.getByRole("link").filter({ hasText: "Listo para entregar" }).first();
    await expect(aviso).toBeVisible();
    await aviso.click();
    await page.waitForURL("**/empleado/seguimiento/tramites");
    await expect(campana).toHaveAttribute("aria-label", `Notificaciones, ${antes} sin leer`);

    await campana.click();
    await page.getByRole("button", { name: "Marcar todo como leído" }).click();
    await expect(campana).toHaveAttribute("aria-label", "Notificaciones, 0 sin leer");
  });

  test("la campanita de Paola trae entradas, comentarios y agotados", async ({ page }) => {
    await entrar(page, "paola");
    await page.getByRole("button", { name: /^Notificaciones/ }).click();
    const lista = page.getByRole("list", { name: "Lista de notificaciones" });
    await expect(lista).toContainText("Se agotó: Regla 30 cm");
    await expect(lista).toContainText("Comentario de Carlos");
    await expect(lista).toContainText("envió una entrada");
  });
});
