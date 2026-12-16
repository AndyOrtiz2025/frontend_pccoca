import { entrar, expect, hoyGuatemala, pedir, test } from "./ayuda";

test.describe("Cuadre de caja", () => {
  test("Paola cierra la caja: apertura, recaudado, diferencia y apertura de mañana", async ({
    page,
  }) => {
    await entrar(page, "paola");
    await page
      .getByRole("navigation", { name: "Menú principal" })
      .getByRole("link", { name: "Cuadre de caja" })
      .click();
    const registrado = page.getByRole("group", { name: "Registrado en el sistema" });
    await expect(registrado).toContainText("Total registrado");
    // Sin los subtítulos de quién es cada venta, pero con cuántas hubo.
    await expect(registrado).not.toContainText("Paola");
    await expect(registrado).toContainText(/Trámites entregados\s*· \d+ trámites?/);
    await expect(registrado).toContainText(/Ventas de Librería y Varios\s*· \d+ ventas?/);
    await expect(page.getByRole("heading", { name: "Por empleado" })).toBeVisible();
    // La fila Total de los empleados es igual al total registrado.
    const filaTotal = page.getByRole("table", { name: "Por empleado" }).getByRole("row").last();
    await expect(filaTotal).toContainText("Total");

    const total = await registrado
      .getByText(/^Q [\d,]+\.\d{2}$/)
      .last()
      .innerText();
    const registradoHoy = Number(total.replace(/[Q ,]/g, ""));
    await expect(filaTotal).toContainText(total);

    // Abrió con Q 100 y recaudó lo registrado + Q 100 + Q 25 de impresiones.
    await page.getByLabel("¿Con cuánto abriste caja hoy? (Q)").fill("100");
    await page.getByLabel("¿Cuánto recaudaron en caja hoy? (Q)").fill(String(registradoHoy + 125));
    const cuenta = page.getByRole("group", { name: "Movimiento del día" });
    await expect(cuenta).toContainText(`Q ${(registradoHoy + 25).toFixed(2)}`);
    const resultado = page.getByRole("status").filter({ hasText: /Saldo a favor|Faltante|exacto/ });
    await expect(resultado).toContainText("Saldo a favor Q 25.00");
    await expect(resultado).toContainText("Ingresos fuera del sistema");

    // Lo que entró por transferencia no está en la caja: cambia la cuenta.
    await page.getByRole("switch", { name: "¿Hubo pagos por transferencia hoy?" }).click();
    await page.getByLabel("Total que entró por transferencia (Q)").fill("10");
    await expect(resultado).toContainText("Saldo a favor Q 35.00");
    await page.getByRole("switch", { name: "¿Hubo pagos por transferencia hoy?" }).click();

    // De dónde sale lo recaudado: apertura + conceptos + fuera del sistema = recaudado.
    const deDonde = page.getByRole("group", { name: "De dónde sale lo recaudado" });
    await expect(deDonde).toContainText("Apertura de caja");
    await expect(deDonde).toContainText("Ingresos fuera del sistema");
    await expect(deDonde).toContainText(`Q ${(registradoHoy + 125).toFixed(2)}`);

    // Mañana abre con Q 150: puede retirar el resto.
    await page.getByLabel("¿Con cuánto abrirás caja mañana? (Q)").fill("150");
    await expect(page.getByText("Puedes retirar")).toBeVisible();
    await page.getByRole("button", { name: "Guardar cuadre" }).click();
    await expect(page.getByText(/Cuadrado por Paola/)).toBeVisible();
    // Guardado: queda bloqueado hasta tocar "Editar cuadre".
    const recaudo = page.getByLabel("¿Cuánto recaudaron en caja hoy? (Q)");
    await expect(recaudo).toBeDisabled();
    await page.getByRole("button", { name: "Editar cuadre" }).click();
    await expect(recaudo).toBeEnabled();
    await recaudo.fill("1");
    await page.getByRole("button", { name: "Cancelar" }).click();
    await expect(recaudo).toBeDisabled();
    await expect(recaudo).toHaveValue(String(registradoHoy + 125));
    await expect(page.getByText("Saldo a favor Q 25.00").first()).toBeVisible();

    // El resumen del mes muestra el día cuadrado y los ingresos fuera del sistema.
    await page.getByRole("link", { name: "Resumen del mes" }).click();
    await page.waitForURL(/\/paola\/caja\/mes/);
    const dias = page.getByRole("table", { name: "Días del mes" });
    await expect(dias).toContainText("+ Q 25.00");
    await expect(dias).toContainText("Entró en el día");
    await expect(dias).toContainText(`Q ${(registradoHoy + 25).toFixed(2)}`);
    await expect(page.getByRole("group", { name: "Totales del mes" })).toContainText(
      "Ingresos fuera del sistema",
    );
    await expect(page.locator("#mes-caja")).toHaveValue(hoyGuatemala().slice(0, 7));
  });

  test("no deja para mañana más de lo que hay en caja", async ({ page }) => {
    await entrar(page, "paola");
    await page.goto("/paola/caja");
    await page.getByLabel("¿Cuánto recaudaron en caja hoy? (Q)").fill("50");
    await page.getByLabel("¿Con cuánto abrirás caja mañana? (Q)").fill("60");
    await page.getByRole("button", { name: "Guardar cuadre" }).click();
    await expect(
      page.getByText("No puedes dejar para mañana más de lo que hay en caja"),
    ).toBeVisible();
  });

  test("un adelanto que sale de la caja se descuenta y se quita con confirmación", async ({
    page,
  }) => {
    await entrar(page, "paola");
    await page.goto("/paola/reportes");
    await page.getByRole("button", { name: "Editar Alquiler" }).click();
    let d = page.getByRole("dialog");
    await d.getByLabel("Monto (Q)").fill("1500");
    await d.getByRole("button", { name: "Guardar" }).click();
    await expect(page.getByRole("list", { name: "Gastos" })).toContainText("Q 1,500.00");

    await page.getByRole("button", { name: "Adelanto a Alquiler" }).click();
    d = page.getByRole("dialog");
    await d.getByLabel("Monto del adelanto (Q)").fill("500");
    await d.getByLabel(/El dinero salió de la caja/).check();
    await d.getByRole("button", { name: "Guardar" }).click();
    const adelantos = page.getByRole("list", { name: "Adelantos de Alquiler" });
    await expect(adelantos).toContainText("salió de la caja");
    await expect(page.getByText("quedan Q 1,000.00").first()).toBeVisible();

    // En el cuadre, lo que salió para el adelanto se suma a lo que entró en el día.
    await page.goto("/paola/caja");
    const cuenta = page.getByRole("group", { name: "Movimiento del día" });
    await expect(cuenta).toContainText("+ Adelanto: Alquiler");
    await expect(cuenta).toContainText("Total que entró en el día");

    // Quitar pide confirmación; cancelar no borra nada.
    await page.goto("/paola/reportes");
    await page.getByRole("button", { name: "Quitar adelanto de Q 500.00" }).click();
    d = page.getByRole("dialog");
    await expect(d).toContainText("¿Quitar el adelanto de Q 500.00");
    await d.getByRole("button", { name: "Cancelar" }).click();
    await expect(adelantos).toContainText("Q 500.00");
    await page.getByRole("button", { name: "Quitar adelanto de Q 500.00" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Quitar" }).click();
    await expect(page.getByRole("list", { name: "Adelantos de Alquiler" })).toHaveCount(0);
  });

  test("solo Paola cuadra la caja", async ({ page }) => {
    await entrar(page, "oscar");
    const hoy = hoyGuatemala();
    const r = await pedir(page, "POST", `/api/caja/dias/${hoy}/cuadre`, { fondo: 0, contado: 0 });
    expect(r.status()).toBe(403);
    await page.goto("/paola/caja");
    await expect(page).not.toHaveURL(/\/paola\/caja/);
  });

  for (const perfil of ["paola", "oscar"] as const) {
    test(`el dashboard de ${perfil} trae el top, la semana y lo que no se mueve`, async ({
      page,
    }) => {
      await entrar(page, perfil);
      await expect(page.getByRole("heading", { name: "Productos más vendidos" })).toBeVisible();
      await expect(
        page.getByRole("list", { name: "Ventas de los últimos 7 días" }).locator("li"),
      ).toHaveCount(7);
      await expect(page.getByRole("heading", { name: "Sin movimiento en 30 días" })).toBeVisible();
      await expect(page.getByRole("heading", { name: /^Entregados · \d+/ })).toBeVisible();
    });
  }

  test("las páginas llevan cabeceras de seguridad", async ({ page }) => {
    const r = await page.goto("/");
    const h = r!.headers();
    expect(h["x-frame-options"]).toBe("DENY");
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(h["x-powered-by"]).toBeUndefined();
  });
});
