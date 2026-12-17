import { expect } from "@playwright/test";
import { entrar, pedir, test } from "./ayuda";

/** PNG real de 1×1 (para que el navegador lo pueda dibujar). */
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

test("Paola pone su foto desde el menú, se ve arriba y en Mi perfil, y la quita", async ({
  page,
}) => {
  await entrar(page, "paola");
  const menu = page.getByRole("banner").locator("button[aria-haspopup=menu]");
  await menu.click();
  await page.getByRole("menuitem", { name: "Cambiar foto" }).click();

  const modal = page.getByRole("dialog", { name: "Foto de perfil" });
  await expect(modal.getByRole("button", { name: "Guardar foto" })).toBeDisabled();
  await modal.getByLabel("Elegir foto de perfil").setInputFiles({
    name: "yo.png",
    mimeType: "image/png",
    buffer: PNG,
  });
  await expect(modal.getByAltText("Vista previa de tu foto")).toBeVisible();
  await modal.getByRole("button", { name: "Guardar foto" }).click();
  await expect(page.getByText("Foto actualizada")).toBeVisible();
  await expect(modal).toBeHidden();

  // Arriba, en el menú, ya es la foto (no la inicial).
  await expect(page.getByRole("banner").locator('img[src^="/api/imagenes/"]')).toBeVisible();

  await page.goto("/paola/perfil");
  await expect(page.getByAltText("Tu foto")).toBeVisible();
  await page.getByRole("button", { name: "Cambiar foto", exact: true }).click();
  await page
    .getByRole("dialog", { name: "Foto de perfil" })
    .getByRole("button", { name: "Quitar foto" })
    .click();
  await expect(page.getByText("Foto quitada")).toBeVisible();
  await expect(page.getByAltText("Tu foto")).toBeHidden();
  await expect(page.getByRole("banner").locator("img")).toHaveCount(0);
});

test("solo se aceptan fotos JPG, PNG o WebP", async ({ page }) => {
  await entrar(page, "oscar");
  await page.goto("/oscar/perfil");
  await page.getByRole("button", { name: "Cambiar foto", exact: true }).click();
  const modal = page.getByRole("dialog", { name: "Foto de perfil" });
  await modal.getByLabel("Elegir foto de perfil").setInputFiles({
    name: "notas.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("hola"),
  });
  await expect(modal.getByText("La foto debe ser JPG, PNG o WebP")).toBeVisible();
  await expect(modal.getByRole("button", { name: "Guardar foto" })).toBeDisabled();
});

test("el empleado no tiene foto de perfil", async ({ page }) => {
  await entrar(page, "empleado");
  await page.getByRole("banner").locator("button[aria-haspopup=menu]").click();
  await expect(page.getByRole("menuitem", { name: "Cambiar foto" })).toHaveCount(0);
  const r = await pedir(page, "DELETE", "/api/perfil/foto");
  expect(r.status()).toBe(403);
});
