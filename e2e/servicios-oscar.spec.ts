import { entrar, expect, pedir, test } from "./ayuda";

test.describe("Servicios técnicos de Oscar", () => {
  test("catálogo: crear con rango, opciones, editar precio y desactivar", async ({
    page,
    browser,
  }) => {
    await entrar(page, "oscar");
    await page.goto("/oscar/servicios");
    await expect(page.getByRole("article")).toHaveCount(7);

    // Nuevo servicio con precio por rango.
    await page.getByRole("button", { name: "Nuevo servicio" }).click();
    let m = page.getByRole("dialog", { name: "Nuevo servicio" });
    await m.getByRole("button", { name: "Agregar servicio" }).click();
    await expect(m.getByText("Escribe el nombre del servicio")).toBeVisible();
    await m.getByLabel("Nombre del servicio").fill("Limpieza de laptop");
    await m.getByLabel("Descripción (opcional)").fill("Limpieza interna y pasta térmica");
    await m.getByRole("radio", { name: "laptop" }).click();
    await m.getByRole("radio", { name: "Rango" }).click();
    await m.getByLabel("Desde (Q)").fill("200");
    await m.getByLabel("Hasta (Q)").fill("100");
    await m.getByRole("button", { name: "Agregar servicio" }).click();
    await expect(m.getByText("El máximo debe ser mayor al mínimo")).toBeVisible();
    await m.getByLabel("Hasta (Q)").fill("350");
    await expect(m.getByText("Q 200.00 – Q 350.00")).toBeVisible();
    await m.getByRole("button", { name: "Agregar servicio" }).click();
    await expect(page.getByText("Limpieza de laptop agregado al catálogo")).toBeVisible();
    const limpieza = page.getByRole("article", { name: "Limpieza de laptop" });
    await expect(limpieza).toContainText("Q 200.00 – Q 350.00");

    // Editar Office: cambiar el precio de una opción; queda el cambio de precio.
    await page.getByRole("button", { name: "Editar Activación de Microsoft Office" }).click();
    m = page.getByRole("dialog", { name: "Editar servicio" });
    await m.getByLabel("Precio de la opción 1").fill("175");
    await m.getByRole("button", { name: "Guardar cambios" }).click();
    const office = page.getByRole("article", { name: "Activación de Microsoft Office" });
    await expect(office).toContainText("Q 175.00");
    await expect(office).toContainText("Antes Q 150.00 – Q 250.00");

    // Desactivar: el empleado ya no lo ve.
    await page.getByRole("button", { name: "Desactivar Reparación de impresoras" }).click();
    await expect(
      page.getByText("Reparación de impresoras ya no les sale a los empleados"),
    ).toBeVisible();
    await expect(page.getByRole("article", { name: "Reparación de impresoras" })).toHaveCount(0);
    await page.getByLabel("Ver desactivados (1)").check();
    await expect(
      page.getByRole("button", { name: "Reactivar Reparación de impresoras" }),
    ).toBeVisible();

    const em = await (await browser.newContext()).newPage();
    await entrar(em, "empleado");
    await em.goto("/empleado/servicios");
    await expect(em.getByRole("article", { name: "Limpieza de laptop" })).toBeVisible();
    await expect(em.getByRole("article", { name: "Reparación de impresoras" })).toHaveCount(0);
    expect(
      (await pedir(em, "POST", "/api/servicios/srv-router/activo", { activo: false })).status(),
    ).toBe(403);
    await em.context().close();
  });

  test("entradas y servicios en proceso, como los trámites de Paola", async ({ page }) => {
    await entrar(page, "oscar");
    await page.goto("/oscar/servicios/entradas");
    await expect(page.getByPlaceholder("Buscar cliente, equipo o quién la recibió")).toBeVisible();
    await page.getByRole("button", { name: "Don Roberto Gómez" }).click();
    await expect(page.getByText("Instalar WhatsApp y respaldar fotos").first()).toBeVisible();
    await page.getByRole("button", { name: "Pasar a En proceso" }).click();
    await expect(page.getByText("Don Roberto Gómez pasó a En proceso")).toBeVisible();

    await page.goto("/oscar/servicios/en-proceso");
    await expect(page.getByPlaceholder("Buscar cliente o equipo")).toBeVisible();
    await page.getByRole("cell", { name: "Don Roberto Gómez" }).click();
    await page.getByLabel("Total (Q)").fill("75");
    await page.getByRole("button", { name: "Guardar precio" }).click();
    await expect(page.getByText("Q 75.00").first()).toBeVisible();
    await page.getByRole("radio", { name: "Listo" }).click();
    await expect(page.getByText("Listo para entregar: el mostrador")).toBeVisible();
  });
});
