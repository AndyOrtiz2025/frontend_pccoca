import { entrar, expect, pedir, test } from "./ayuda";

test.describe("Pestaña de notificaciones", () => {
  test("Paola ve todas, filtra, marca como leídas y elimina", async ({ page }) => {
    await entrar(page, "paola");
    // Desde la campanita: "Ver todas".
    await page.getByRole("button", { name: /^Notificaciones, \d+ sin leer/ }).click();
    await page.getByRole("link", { name: "Ver todas las notificaciones" }).click();
    await expect(page).toHaveURL(/\/paola\/notificaciones$/);
    await expect(page.getByRole("heading", { name: "Notificaciones" }).first()).toBeVisible();

    const lista = page.getByRole("list", { name: "Todas las notificaciones" });
    const filas = lista.getByRole("listitem");
    const total = await filas.count();
    expect(total).toBeGreaterThan(1);

    // Filtro por tipo.
    await page.getByLabel("Tipo de aviso").selectOption("agotado");
    await expect(filas.first()).toContainText("Se agotó");
    await page.getByLabel("Tipo de aviso").selectOption("");

    // Marcar una como leída: sale de "Sin leer".
    const primera = filas.first();
    const titulo = (await primera.locator("span.block").first().textContent())!;
    await primera.getByRole("button", { name: /^Marcar como leída/ }).click();
    await expect(primera.getByLabel("Sin leer")).toHaveCount(0);
    await page.getByRole("tab", { name: /Sin leer/ }).click();
    await expect(lista.getByText(titulo, { exact: true })).toHaveCount(0);
    await page.getByRole("tab", { name: /Todas/ }).click();

    // Eliminar las leídas (con confirmación): la que marcó y las que ya abrió en su pantalla
    // (las de ejemplo leídas caducan a los 15 días, así que pueden ser solo una).
    await page.getByRole("button", { name: "Eliminar leídas" }).click();
    const leidas = total - (await lista.getByLabel("Sin leer").count());
    expect(leidas).toBeGreaterThanOrEqual(1);
    await page.getByRole("button", { name: "Sí, eliminar" }).click();
    await expect(
      page.getByText(
        leidas === 1 ? "Se eliminó 1 notificación" : `Se eliminaron ${leidas} notificaciones`,
      ),
    ).toBeVisible();
    await expect(filas).toHaveCount(total - leidas);
    await expect(page.getByRole("button", { name: "Eliminar leídas" })).toBeDisabled();

    // Elegir dos y eliminarlas.
    await filas.nth(0).getByRole("checkbox").check();
    await filas.nth(1).getByRole("checkbox").check();
    await page.getByRole("button", { name: "Eliminar", exact: true }).click();
    await page.getByRole("button", { name: "Sí, eliminar" }).click();
    // Si antes también se eliminaron 2, ese aviso puede seguir en pantalla: se revisa el último.
    await expect(page.getByText("Se eliminaron 2 notificaciones").last()).toBeVisible();
    await expect(filas).toHaveCount(total - leidas - 2);

    // No vuelven al recargar.
    await page.reload();
    await expect(filas).toHaveCount(total - leidas - 2);
  });

  test("cada quien las suyas y el empleado no tiene la pestaña", async ({ page }) => {
    await entrar(page, "oscar");
    await expect(
      page.getByRole("navigation", { name: "Menú principal" }).getByRole("link", {
        name: /Notificaciones/,
      }),
    ).toBeVisible();
    const r = await pedir(page, "DELETE", "/api/notificaciones", { ids: ["comentario-de-paola"] });
    expect(await r.json()).toEqual({ eliminadas: 0 });
    expect((await pedir(page, "DELETE", "/api/notificaciones", { ids: [] })).status()).toBe(400);

    await page.goto("/api/auth/salir");
    await entrar(page, "empleado");
    await page.getByRole("button", { name: /^Notificaciones, \d+ sin leer/ }).click();
    await expect(page.getByRole("link", { name: "Ver todas las notificaciones" })).toHaveCount(0);
  });
});
