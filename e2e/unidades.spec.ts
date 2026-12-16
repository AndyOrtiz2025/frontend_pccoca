import { entrar, expect, test } from "./ayuda";

test.describe("Productos por metro, yarda, pliego…", () => {
  test("el empleado vende por yarda y el comprobante dice yardas", async ({ page }) => {
    await entrar(page, "empleado");
    await page.goto("/empleado/productos/libreria");
    const tarjeta = page.getByRole("article").filter({ hasText: "Nylon adhesivo transparente" });
    await expect(tarjeta).toContainText("Yarda / Rollo");
    await expect(tarjeta).toContainText("/ yarda");
    await tarjeta.getByRole("button", { name: "Agregar Nylon adhesivo transparente" }).click();
    const d = page.getByRole("dialog");
    await d.getByRole("radio", { name: "Por yarda" }).click();
    await d.getByRole("textbox", { name: /Cantidad/ }).fill("3");
    await expect(d.getByText("Cantidad (yardas)")).toBeVisible();
    await d.getByRole("button", { name: "Agregar al carrito" }).click();

    const carrito = page.getByRole("complementary", { name: "Carrito" });
    await expect(carrito.getByText("Por yarda")).toBeVisible();
    await carrito.getByRole("button", { name: "Confirmar venta" }).click();
    await page
      .getByRole("dialog", { name: "Revisa la venta" })
      .getByRole("button", { name: /^Confirmar venta/ })
      .click();
    const comprobante = page.getByRole("dialog", { name: "Comprobante de venta" });
    await expect(comprobante.getByText("3 yardas × Q 6.00")).toBeVisible();
  });

  test("Oscar crea un producto por metro y define cuándo le avisa el semáforo", async ({
    page,
  }) => {
    await entrar(page, "oscar");
    await page.goto("/oscar/tecnologia");
    await page.getByRole("button", { name: "Nuevo producto" }).click();
    const d = page.getByRole("dialog");
    await d.getByLabel("Nombre del producto").fill("Cable de red UTP Cat 6");
    await d.getByRole("radio", { name: "En caja o paquete" }).click();
    await d.getByLabel("¿Cómo se llama?").selectOption("Rollo");
    await d.getByLabel("Lo suelto se vende por").selectOption("Metro");
    await expect(d.getByLabel("Metros por rollo")).toBeVisible();
    await d.getByLabel("Metros por rollo").fill("305");
    await d.getByLabel("Costo por rollo (Q)").fill("500");
    await expect(d.getByText("Costo por metro")).toBeVisible();
    await d.getByLabel("Precio por rollo (Q)").fill("3050");
    await d.getByLabel("Precio por metro (Q)").fill("10");
    await d.getByLabel("Rollos sin abrir").fill("1");
    await d.getByLabel("Metros sueltos").fill("0");
    await d.getByRole("button", { name: "Agregar producto" }).click();
    await expect(page.getByText("Cable de red UTP Cat 6 agregado")).toBeVisible();
    await expect(page.getByText("0 metros sueltos · 1 rollo").first()).toBeVisible();
    await expect(page.getByText("Rollo de 305 metros").first()).toBeVisible();

    // Semáforo: Oscar pone desde cuántas es bajo y medio (con tope de 6 cifras).
    await page.getByRole("button", { name: "Nuevo producto" }).click();
    await expect(d.getByLabel("Stock bajo")).toHaveValue("7");
    await expect(d.getByLabel("Stock medio")).toHaveValue("20");
    await d.getByLabel("Stock medio").fill("165165151515");
    await expect(d.getByLabel("Stock medio")).toHaveValue("165165");
    await d.getByLabel("Nombre del producto").fill("Mouse USB");
    await d.getByLabel("Costo de compra por unidad (Q)").fill("40");
    await d.getByLabel("Precio de venta (Q)").fill("60");
    await d.getByLabel("Stock inicial").fill("10");
    await d.getByLabel("Stock bajo").fill("5");
    await d.getByLabel("Stock medio").fill("5");
    await d.getByRole("button", { name: "Agregar producto" }).click();
    await expect(d.getByText("El stock medio debe ser mayor que el stock bajo")).toBeVisible();
    await d.getByLabel("Stock medio").fill("12");
    await expect(d.getByText("Stock alto: más de 12 unidades")).toBeVisible();
    await d.getByRole("button", { name: "Agregar producto" }).click();
    await expect(page.getByText("Mouse USB agregado")).toBeVisible();
    // 10 unidades: medio (naranja), y se ve desde cuántas avisa.
    const fila = page.getByRole("row", { name: /Mouse USB/ });
    await expect(fila.getByText("Bajo con 5 · medio con 12")).toBeVisible();
  });
});

test("avisa si el producto ya existe y deja guardarlo si es otro", async ({ page }) => {
  await entrar(page, "paola");
  await page.goto("/paola/productos/libreria");
  await page.getByRole("button", { name: "Nuevo producto" }).click();
  const d = page.getByRole("dialog");
  await d.getByLabel("Nombre del producto").fill("Naylon");
  // Sin costo no deja guardar (el costo es obligatorio).
  await d.getByLabel("Precio de venta (Q)").fill("3.50");
  await d.getByRole("button", { name: "Agregar producto" }).click();
  await expect(d.getByText("Escribe el costo", { exact: true }).first()).toBeVisible();
  await d.getByLabel("Costo de compra por unidad (Q)").fill("2");
  await d.getByRole("button", { name: "Agregar producto" }).click();
  const aviso = d.getByRole("alert");
  await expect(aviso).toContainText("Hay productos con un nombre parecido");
  await expect(aviso).toContainText("Nylon adhesivo transparente · LIB-0080");
  // "Revisar" vuelve al formulario sin guardar.
  await d.getByRole("button", { name: "Revisar" }).click();
  await expect(d.getByRole("button", { name: "Agregar producto" })).toBeVisible();
  await d.getByRole("button", { name: "Agregar producto" }).click();
  await d.getByRole("button", { name: "Sí, es otro producto" }).click();
  await expect(page.getByText("Naylon agregado a Librería")).toBeVisible();
});
