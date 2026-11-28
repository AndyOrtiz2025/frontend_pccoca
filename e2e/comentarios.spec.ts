import { entrar, expect, pedir, test } from "./ayuda";

test.describe("Comentarios y Block de notas", () => {
  test("Carlos manda a Paola, ella lo ve, lo marca como entendido y Carlos ve el estado", async ({
    page,
    browser,
  }) => {
    await entrar(page, "empleado");
    await page.getByRole("button", { name: "Enviar comentario" }).first().click();
    let d = page.getByRole("dialog");
    await d.getByRole("radio", { name: /Paola/ }).click();
    await d.getByLabel("Comentario", { exact: true }).fill("Se terminó la tinta negra");
    await d.getByRole("button", { name: "Enviar" }).click();
    await expect(page.getByText("Comentario enviado a Paola")).toBeVisible();

    // Paola: el contador del menú cuenta el nuevo (2 de prueba + 1).
    const pa = await (
      await browser.newContext({ viewport: { width: 1440, height: 900 } })
    ).newPage();
    await entrar(pa, "paola");
    const menu = pa.getByRole("navigation", { name: "Menú principal" });
    await expect(menu.getByRole("link", { name: /Comentarios/ })).toContainText("3");
    await pa.goto("/paola/comentarios");
    const lista = pa.getByRole("list", { name: "Lista de comentarios" });
    await expect(lista).toContainText("Se terminó la tinta negra");
    // Al abrir la bandeja, el contador se va.
    await expect(menu.getByRole("link", { name: /Comentarios/ })).not.toContainText("3");

    // Carlos ya lo ve como "Visto".
    await page.getByRole("button", { name: "Enviar comentario" }).first().click();
    d = page.getByRole("dialog");
    await d.getByRole("tab", { name: "Enviados" }).click();
    const enviados = d.getByRole("list", { name: "Mis comentarios enviados" });
    await expect(enviados.getByRole("listitem").first()).toContainText("Visto");
    await d.getByRole("button", { name: "Cerrar" }).last().click();

    // Paola lo marca como entendido: pasa a la otra pestaña.
    const item = lista.getByRole("listitem").filter({ hasText: "Se terminó la tinta negra" });
    await item.getByRole("button", { name: "Entendido" }).click();
    await expect(lista).not.toContainText("Se terminó la tinta negra");
    await pa.getByRole("tab", { name: /Entendidos/ }).click();
    await expect(lista).toContainText("Se terminó la tinta negra");

    await page.getByRole("button", { name: "Enviar comentario" }).first().click();
    d = page.getByRole("dialog");
    await d.getByRole("tab", { name: "Enviados" }).click();
    await expect(
      d.getByRole("list", { name: "Mis comentarios enviados" }).getByRole("listitem").first(),
    ).toContainText("Entendido");

    // Oscar no lo ve.
    const os = await (
      await browser.newContext({ viewport: { width: 1440, height: 900 } })
    ).newPage();
    await entrar(os, "oscar");
    await os.goto("/oscar/comentarios");
    await expect(os.getByRole("list", { name: "Lista de comentarios" })).toContainText(
      "impresora 2",
    );
    await expect(os.getByText("Se terminó la tinta negra")).toHaveCount(0);
    await pa.context().close();
    await os.context().close();
  });

  test("Paola crea, busca, edita y borra notas; Oscar tiene las suyas", async ({
    page,
    browser,
  }) => {
    await entrar(page, "paola");
    await page.goto("/paola/notas");
    await page.getByRole("button", { name: "Nueva nota" }).click();
    let d = page.getByRole("dialog");
    await d.getByLabel("Título").fill("Clientes de NIT");
    await d.getByLabel("Contenido").fill("Recordar a Ana que actualice su RTU");
    await d.getByRole("button", { name: "Guardar" }).click();
    const notas = page.getByRole("list", { name: "Mis notas" });
    await expect(notas).toContainText("Clientes de NIT");

    await page.getByLabel("Buscar nota").fill("rtu");
    await expect(notas.getByRole("listitem")).toHaveCount(1);
    await page.getByLabel("Buscar nota").fill("");

    await page.getByRole("button", { name: "Editar Clientes de NIT" }).click();
    d = page.getByRole("dialog");
    await d.getByLabel("Título").fill("Clientes de NIT 2027");
    await d.getByRole("button", { name: "Guardar" }).click();
    await expect(notas).toContainText("Clientes de NIT 2027");
    await expect(notas.getByRole("listitem").first()).toContainText("Editada");

    await page.getByRole("button", { name: "Borrar Clientes de NIT 2027" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Borrar" }).click();
    await expect(notas).not.toContainText("Clientes de NIT 2027");

    const os = await (
      await browser.newContext({ viewport: { width: 1440, height: 900 } })
    ).newPage();
    await entrar(os, "oscar");
    await os
      .getByRole("navigation", { name: "Menú principal" })
      .getByRole("link", { name: "Block de notas" })
      .click();
    await expect(os.getByRole("list", { name: "Mis notas" })).toContainText(
      "Repuestos por cotizar",
    );
    await expect(os.getByText("Pedidos de diciembre")).toHaveCount(0);
    await os.context().close();
  });

  test("el empleado no tiene bandeja ni notas", async ({ page }) => {
    await entrar(page, "empleado");
    expect((await pedir(page, "POST", "/api/comentarios/vistos")).status()).toBe(403);
    expect(
      (await pedir(page, "POST", "/api/notas", { titulo: "x", contenido: "y" })).status(),
    ).toBe(403);
    expect((await pedir(page, "POST", "/api/comentarios/cm-1/entendido")).status()).toBe(403);
  });
});
