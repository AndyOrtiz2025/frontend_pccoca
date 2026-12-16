import { entrar, expect, pedir, test } from "./ayuda";

test.describe("Cajas en bodega, precio programado y proveedores", () => {
  test("Paola crea un producto cuya caja no se vende y el Empleado lo ve sin recargar", async ({
    page,
    browser,
  }) => {
    // Carlos ya tiene abierta la venta de Librería.
    await entrar(page, "empleado");
    await page.goto("/empleado/productos/libreria");
    await expect(
      page.getByRole("article").filter({ hasText: "Folder tamaño carta" }),
    ).toBeVisible();

    // Mientras tanto Paola crea el producto (en otra ventana).
    const ctx = await browser.newContext();
    const paola = await ctx.newPage();
    await entrar(paola, "paola");
    await paola.goto("/paola/productos/libreria");
    await paola.getByRole("button", { name: "Nuevo producto" }).click();
    const d = paola.getByRole("dialog");
    await d.getByLabel("Nombre del producto").fill("Silicón líquido 100 ml");
    await d.getByRole("radio", { name: "En caja o paquete" }).click();
    await d.getByLabel("Unidades por caja").fill("24");
    await d.getByLabel("Costo por caja (Q)").fill("144");
    await expect(d.getByText("Q 6.00")).toBeVisible();
    await d.getByRole("radio", { name: "No, solo por unidad" }).click();
    await expect(d.getByLabel("Precio por caja (Q)")).toHaveCount(0);
    await expect(d.getByText("Las cajas se guardan cerradas en bodega")).toBeVisible();
    await d.getByLabel("Precio por unidad suelta (Q)").fill("10");
    await d.getByLabel("Cajas en bodega").fill("2");
    await d.getByLabel("Unidades a la venta").fill("30");
    await d.getByRole("button", { name: "Agregar producto" }).click();
    await expect(d).toBeHidden();
    const fila = paola.getByRole("row").filter({ hasText: "Silicón líquido 100 ml" });
    await expect(fila.getByText("Caja no se vende")).toBeVisible();
    await expect(fila.getByText("30 unidades a la venta · 2 cajas en bodega")).toBeVisible();
    await ctx.close();

    // Carlos se mueve dentro de la app (sin recargar) y al volver a Librería ya le aparece.
    const menu = page.getByRole("navigation", { name: "Menú principal" });
    await menu.getByRole("link", { name: "Productos Varios" }).click();
    await expect(page).toHaveURL(/\/empleado\/productos\/varios$/);
    await menu.getByRole("link", { name: "Librería" }).click();
    await expect(page).toHaveURL(/\/empleado\/productos\/libreria$/);
    const tarjeta = page.getByRole("article").filter({ hasText: "Silicón líquido 100 ml" });
    await expect(tarjeta).toBeVisible();
    await tarjeta.getByRole("button", { name: "Agregar Silicón líquido 100 ml" }).click();
    const modal = page.getByRole("dialog");
    await expect(modal.getByRole("radiogroup", { name: "Presentación" })).toHaveCount(0);
    await modal.getByRole("button", { name: "Cancelar" }).click();
  });

  test("abrir cajas de bodega, avisos y precio programado", async ({ page }) => {
    // Se vendió casi todo lo del estante: el semáforo dice que abran cajas.
    await entrar(page, "empleado");
    const r = await pedir(page, "POST", "/api/ventas", {
      lineas: [{ productoId: "p-lib-0095", tipo: "venta", presentacion: "unidad", cantidad: 25 }],
    });
    expect(r.ok()).toBeTruthy();

    await page.goto("/api/auth/salir");
    await entrar(page, "paola");
    await expect(page.getByText("Abre cajas: quedan 3 en bodega")).toBeVisible();
    await page.goto("/paola/productos/libreria");
    const fila = page.getByRole("row").filter({ hasText: "Resistol 4 oz" });
    await expect(fila.getByText("Abre cajas: hay 3 cajas en bodega")).toBeVisible();
    await fila.getByRole("button", { name: "Abrir cajas de Resistol 4 oz" }).click();
    const d = page.getByRole("dialog", { name: "Abrir cajas" });
    await d.getByRole("button", { name: "Más" }).click();
    await expect(d.getByText("Quedarán 1 caja en bodega.")).toBeVisible();
    await d.getByRole("button", { name: "Abrir 2 cajas" }).click();
    await expect(page.getByText("Se abrieron 2 cajas: 48 unidades más a la venta")).toBeVisible();
    await expect(fila.getByText("53 unidades a la venta · 1 caja en bodega")).toBeVisible();

    // Compra más cara: programar el precio para cuando se acaben las anteriores.
    await pedir(page, "POST", "/api/compras", {
      proveedorId: "prov-1",
      fecha: new Date().toLocaleDateString("en-CA", { timeZone: "America/Guatemala" }),
      lineas: [
        {
          productoId: "p-lib-0095",
          presentacion: "paquete",
          cantidad: 1,
          danadas: 0,
          costoUnitario: 132,
        },
      ],
    });
    await page.reload();
    await fila.getByRole("button", { name: /Programar precio \(quedan 77 anteriores\)/ }).click();
    const prog = page.getByRole("dialog", { name: "Precio programado" });
    await prog.getByLabel("Precio nuevo por unidad (Q)").fill("9");
    await prog.getByRole("button", { name: "Guardar" }).click();
    await expect(fila.getByText("→ Q 9.00 al acabarse 77")).toBeVisible();
    await expect(fila.getByText("Q 8.00").first()).toBeVisible();
  });

  test("Nuevo pedido muestra todo lo que le compras al proveedor", async ({ page }) => {
    await entrar(page, "paola");
    await page.goto("/paola/pedidos/nuevo?proveedor=prov-1");
    const panel = page.getByRole("list", { name: "Productos que le compras" });
    await expect(
      page.getByRole("heading", { name: "Todo lo que le compras a Distribuidora Huehue" }),
    ).toBeVisible();
    const resistol = panel.getByRole("listitem").filter({ hasText: "Resistol 4 oz" });
    await expect(resistol.getByText("Costo guardado: Q 120.00 por caja")).toBeVisible();
    await resistol.getByRole("button", { name: "Agregar Resistol 4 oz al pedido" }).click();
    await expect(resistol.getByText("Agregado")).toBeVisible();

    await page.goto("/paola/proveedores/prov-1");
    await expect(page.getByRole("heading", { name: "Productos que le compras" })).toBeVisible();
    await expect(
      page.getByRole("list", { name: "Productos que le compras" }).getByText("Resistol 4 oz"),
    ).toBeVisible();
  });
});

test.describe("Devoluciones: boleta ya usada", () => {
  test("avisa lo que ya se devolvió, pide autorización, quitar y Hechas", async ({ page }) => {
    await entrar(page, "empleado");
    const venta = await pedir(page, "POST", "/api/ventas", {
      lineas: [{ productoId: "p-lib-0050", tipo: "venta", presentacion: "unidad", cantidad: 3 }],
    });
    const numero: string = (await venta.json()).comprobante.numero;

    const devolverUno = async () => {
      await page.getByLabel("No. del comprobante").fill(numero);
      await page.getByLabel("No. del comprobante").press("Enter");
      await page.getByRole("button", { name: "Más Cuaderno universitario" }).click();
      await page
        .getByRole("radiogroup", { name: "¿Cómo viene Cuaderno universitario?" })
        .getByRole("radio", { name: /Buen estado/ })
        .click();
      const llevar = page.getByLabel("El mismo producto u otro");
      await llevar.fill("Cuaderno universitario");
      await llevar.press("Enter");
    };

    await page.goto("/empleado/devoluciones");
    await devolverUno();
    // Agregó uno de más por error: lo quita con el bote.
    const llevar = page.getByLabel("El mismo producto u otro");
    await llevar.fill("resma");
    await llevar.press("Enter");
    await page.getByRole("button", { name: "Quitar Hojas carta 75g (resma)" }).click();
    await expect(
      page.getByRole("group", { name: "Cantidad de Hojas carta 75g (resma)" }),
    ).toHaveCount(0);
    await page.getByRole("button", { name: "Confirmar cambio" }).click();
    await page
      .getByRole("dialog", { name: "Comprobante de cambio" })
      .getByRole("button", { name: "Nueva devolución" })
      .click();

    // Misma boleta: aviso grande con lo que ya se devolvió.
    await page.getByLabel("No. del comprobante").fill(numero);
    await page.getByLabel("No. del comprobante").press("Enter");
    const aviso = page.getByRole("alert").filter({ hasText: "Esta boleta ya fue usada" });
    await expect(aviso).toBeVisible();
    await expect(aviso.getByText("D-000001")).toBeVisible();
    await expect(
      aviso.getByText("Devolvió: 1 × Cuaderno universitario (buen estado)"),
    ).toBeVisible();
    await expect(page.getByText("vendidas 3 · ya devueltas 1 · puede devolver 2")).toBeVisible();

    await page.getByRole("button", { name: "Más Cuaderno universitario" }).click();
    await page
      .getByRole("radiogroup", { name: "¿Cómo viene Cuaderno universitario?" })
      .getByRole("radio", { name: /Buen estado/ })
      .click();
    await llevar.fill("Cuaderno universitario");
    await llevar.press("Enter");
    await expect(page.getByRole("button", { name: "Confirmar cambio" })).toBeDisabled();
    await aviso.getByLabel("¿Quién autorizó?").selectOption("Paola");
    await aviso.getByLabel("Motivo de la autorización").fill("Le faltó devolver otro");
    await page.getByRole("button", { name: "Confirmar cambio" }).click();
    const ticket = page.getByRole("dialog", { name: "Comprobante de cambio" });
    await expect(ticket.getByText(`${numero} (2.ª devolución)`)).toBeVisible();
    await ticket.getByRole("button", { name: "Nueva devolución" }).click();

    // Pestaña "Hechas": buscar y volver a abrir el comprobante.
    await page.getByRole("tab", { name: /Hechas/ }).click();
    await page.getByLabel("Buscar devolución").fill("D-000002");
    await page.getByRole("button", { name: /D-000002/ }).click();
    await expect(page.getByRole("dialog", { name: "Comprobante de cambio" })).toBeVisible();
  });

  test("devoluciones de hoy en los dashboards y la lista de Oscar", async ({ page }) => {
    await entrar(page, "empleado");
    await expect(page.getByText("Devoluciones de hoy")).toBeVisible();
    await page.goto("/api/auth/salir");
    await entrar(page, "oscar");
    await expect(page.getByText("Devoluciones de hoy")).toBeVisible();
    await page.getByRole("link", { name: "Devoluciones" }).first().click();
    await expect(page).toHaveURL(/\/oscar\/devoluciones$/);
    await expect(page.getByText("Devoluciones del mes")).toBeVisible();
  });
});
