import { entrar, expect, pedir, test } from "./ayuda";

test.describe("Trámites que Paola hace por su cuenta", () => {
  test("Nuevo trámite para el mostrador: el empleado cobra lo que falta y cuenta en la caja", async ({
    page,
    browser,
  }) => {
    const pa = await (
      await browser.newContext({ viewport: { width: 1440, height: 900 } })
    ).newPage();
    await entrar(pa, "paola");
    await pa.goto("/paola/tramites/en-proceso");
    await pa.getByRole("button", { name: "Nuevo trámite" }).click();
    const d = pa.getByRole("dialog");
    await d.getByLabel("¿Qué trámite fue?").fill("Constancia de inscripción RTU");
    await d.getByLabel("Total (Q)").fill("100");
    await d.getByLabel("Cliente (opcional)").fill("Rosa Pérez");
    // El teléfono solo deja 8 números y pone el guion.
    await d.getByLabel("Teléfono (opcional)").fill("123456789");
    await expect(d.getByLabel("Teléfono (opcional)")).toHaveValue("1234-5678");
    await d.getByLabel("¿Ya pagó algo? (Q, opcional)").fill("20");
    await d.getByRole("radio", { name: "Transferencia" }).click();
    await expect(d).toContainText("al mostrador le sale cobrar Q 80.00");
    await d.getByRole("button", { name: "Guardar" }).click();
    await expect(pa.getByText("Listo para que el mostrador lo entregue")).toBeVisible();
    await expect(pa.getByRole("cell", { name: "Rosa Pérez" })).toBeVisible();

    // El mostrador lo ve listo y cobra solo lo que falta.
    await entrar(page, "empleado");
    const fila = page.getByRole("row").filter({ hasText: "Rosa Pérez" });
    await fila.getByRole("button", { name: "Entregar" }).click();
    const conf = page.getByRole("dialog");
    await expect(conf.getByText("Q 80.00")).toBeVisible();
    await conf.getByRole("button", { name: "Sí, marcar entregado" }).click();
    await expect(page.getByText("Entregado a Rosa Pérez")).toBeVisible();

    // En la caja cuenta el total y lo de la transferencia no se espera en efectivo.
    await pa.goto("/paola/caja");
    await expect(pa.getByRole("group", { name: "Registrado en el sistema" })).toContainText(
      /Trámites entregados\s*· 1 trámite/,
    );
    await pa.getByLabel("¿Cuánto recaudaron en caja hoy? (Q)").fill("1");
    await expect(pa.getByRole("group", { name: "Movimiento del día" })).toContainText(
      "+ Trámites de Paola por transferencia",
    );
    await pa.context().close();
  });

  test("en el cierre de caja anota los que hizo y los puede quitar", async ({ page }) => {
    await entrar(page, "paola");
    await page.goto("/paola/caja");
    const form = page.getByRole("form", { name: "Anotar trámite de Paola" });
    await form.getByLabel("¿Qué trámite fue?").fill("Declaración mensual IVA");
    await form.getByLabel("Costó (Q)").fill("50");
    await form.getByRole("button", { name: "Anotar" }).click();
    await expect(page.getByText("Trámite anotado")).toBeVisible();

    await form.getByLabel("¿Qué trámite fue?").fill("Copia de DPI");
    await form.getByLabel("Costó (Q)").fill("5");
    await form.getByRole("radio", { name: "Transferencia" }).click();
    await form.getByRole("button", { name: "Anotar" }).click();

    const lista = page.getByRole("list", { name: "Trámites que hizo Paola" });
    await expect(lista).toContainText("Declaración mensual IVA");
    await expect(lista).toContainText("Pagó en el local");
    await expect(lista).toContainText("Transferencia");
    await expect(lista).toContainText("Q 55.00");
    await expect(page.getByRole("group", { name: "Registrado en el sistema" })).toContainText(
      /Trámites entregados\s*· 2 trámites/,
    );

    // Quitar pide confirmación.
    await lista.getByRole("button", { name: "Quitar Copia de DPI" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Quitar" }).click();
    await expect(lista).not.toContainText("Copia de DPI");
    await expect(lista).toContainText("Q 50.00");
  });

  test("solo Paola registra trámites por su cuenta", async ({ page }) => {
    await entrar(page, "empleado");
    const r = await pedir(page, "POST", "/api/tramites-de-paola", {
      nombre: "RTU",
      monto: 5,
      modo: "entregado",
      medio: "caja",
    });
    expect(r.status()).toBe(403);
  });
});
