import { entrar, expect, test } from "./ayuda";

const PDF = {
  name: "constancia.pdf",
  mimeType: "application/pdf",
  buffer: Buffer.concat([Buffer.from("%PDF-1.4\n"), Buffer.alloc(64)]),
};

test.describe("Trámites: archivos, tarjeta SAT y notas del mostrador", () => {
  test("Paola deja archivos y la tarjeta; el mostrador los descarga y le deja una nota", async ({
    page,
    browser,
  }) => {
    const ctx = await browser.newContext();
    const pa = await ctx.newPage();
    await entrar(pa, "paola");
    await pa.goto("/paola/tramites/en-proceso");
    await pa
      .getByRole("row")
      .filter({ hasText: "Recuperación de agencia virtual" })
      .getByRole("cell", { name: "Juan Carlos Castillo" })
      .click();

    // Archivos para entregar.
    await pa.locator("input[type=file]").setInputFiles(PDF);
    await pa.getByRole("button", { name: "Guardar archivo" }).click();
    await expect(pa.getByText("Archivo guardado")).toBeVisible();
    await expect(
      pa.getByRole("list", { name: "Archivos para entregar" }).getByText("constancia.pdf"),
    ).toBeVisible();

    // Tarjeta SAT: valida y guarda.
    await pa.getByRole("button", { name: "Guardar tarjeta" }).click();
    await expect(pa.getByText("Revisa el NIT")).toBeVisible();
    await expect(pa.getByLabel("Nombre completo")).toHaveValue("Juan Carlos Castillo");
    await pa.getByLabel("NIT").fill("1234567-8");
    await pa.getByLabel("Contraseña de Agencia Virtual").fill("Agencia#2026");
    await pa.getByLabel("Correo", { exact: true }).fill("juancarlos@gmail.com");
    await pa.getByLabel("Contraseña del correo").fill("Correo#2026");
    await pa.getByRole("button", { name: "Guardar tarjeta" }).click();
    await expect(pa.getByText("Tarjeta guardada: ya la puedes descargar")).toBeVisible();
    const descarga = pa.waitForEvent("download");
    await pa.getByRole("button", { name: "Descargar tarjeta SAT" }).click();
    expect((await descarga).suggestedFilename()).toBe("tarjeta-sat-juan-carlos-castillo.pdf");
    await pa.getByRole("radio", { name: "Listo" }).click();
    await expect(pa.getByText("Listo para entregar: el mostrador")).toBeVisible();

    // El mostrador: descarga archivo y tarjeta, y le deja una nota a Paola.
    await entrar(page, "empleado");
    await page.goto("/empleado/seguimiento/tramites");
    await page
      .getByRole("row")
      .filter({ hasText: "Recuperación de agencia virtual" })
      .getByRole("cell", { name: "Juan Carlos Castillo" })
      .click();
    const archivo = page.waitForEvent("download");
    await page.getByRole("link", { name: "Descargar constancia.pdf" }).click();
    expect((await archivo).suggestedFilename()).toBe("constancia.pdf");
    const t = page.waitForEvent("download");
    await page.getByRole("button", { name: "Descargar tarjeta SAT" }).click();
    expect((await t).suggestedFilename()).toBe("tarjeta-sat-juan-carlos-castillo.pdf");
    await page.getByLabel("Nota para Paola").fill("Ya lo cobré, gracias");
    await page.getByRole("button", { name: "Enviar", exact: true }).click();
    await expect(
      page.getByRole("list", { name: "Notas con Paola" }).getByText("Ya lo cobré, gracias"),
    ).toBeVisible();

    // A Paola le llega el aviso y ve la nota en el trámite.
    await pa.reload();
    await pa.getByRole("button", { name: /^Notificaciones/ }).click();
    await expect(pa.getByRole("list", { name: "Lista de notificaciones" })).toContainText(
      "Carlos dejó una nota: Juan Carlos Castillo",
    );
    await ctx.close();
  });

  test("el catálogo marca qué trámites llevan tarjeta SAT", async ({ page }) => {
    await entrar(page, "paola");
    await page.goto("/paola/tramites");
    await page.getByRole("button", { name: "Editar Recuperación de agencia virtual" }).click();
    const d = page.getByRole("dialog");
    await expect(d.getByRole("switch", { name: "Sí" })).toBeChecked();
  });
});

test.describe("Cajas, uso interno y textos", () => {
  test("el Empleado elige cuántas cajas abrir", async ({ page }) => {
    await entrar(page, "empleado");
    await page.goto("/empleado/productos/libreria");
    await page.getByRole("button", { name: "Agregar Resistol 4 oz" }).click();
    const d = page.getByRole("dialog");
    await d.getByRole("button", { name: "Abrir más cajas" }).click();
    await d.getByRole("button", { name: "Abrir 2 cajas" }).click();
    await expect(page.getByText("Se abrieron 2 cajas: 48 unidades sueltas más")).toBeVisible();
    // Pide de más: no dice cuántas hay.
    for (let i = 0; i < 4; i++) await d.getByRole("button", { name: "Abrir más cajas" }).click();
    await d.getByRole("button", { name: "Abrir 5 cajas" }).click();
    await expect(page.getByText("No hay tantas cajas cerradas, prueba con menos")).toBeVisible();
  });

  test("Oscar tiene uso interno y el texto dice 'el rollo completo'", async ({ page }) => {
    await entrar(page, "oscar");
    await page.goto("/oscar/tecnologia");
    await page.getByRole("button", { name: "Nuevo producto" }).click();
    const d = page.getByRole("dialog");
    await expect(d.getByText("Uso interno del negocio")).toBeVisible();
    await d.getByRole("radio", { name: "En caja o paquete" }).click();
    await d.getByLabel("¿Cómo se llama?").selectOption("Rollo");
    await expect(d.getByText("¿También vendes el rollo completo?")).toBeVisible();
    await d.getByRole("radio", { name: "No, solo por unidad" }).click();
    await expect(d.getByText("Los rollos se guardan cerrados en bodega")).toBeVisible();
    // Lo suelto ya no tiene límite (pueden ser de varios rollos abiertos).
    await d.getByRole("radio", { name: "Sí, también el rollo" }).click();
    await d.getByLabel("Nombre del producto").fill("Cable coaxial RG6");
    await d.getByLabel("Unidades por rollo").fill("100");
    await d.getByLabel("Costo por rollo (Q)").fill("300");
    await d.getByLabel("Precio por rollo (Q)").fill("450");
    await d.getByLabel("Precio por unidad suelta (Q)").fill("6");
    await d.getByLabel("Unidades sueltas").fill("150");
    await d.getByRole("button", { name: "Agregar producto" }).click();
    await expect(page.getByText("Cable coaxial RG6 agregado")).toBeVisible();
  });
});
