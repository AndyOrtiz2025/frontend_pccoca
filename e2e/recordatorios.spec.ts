import { entrar, expect, hoyGuatemala, pedir, test } from "./ayuda";

test.describe("Recordatorios", () => {
  test("Paola crea, pospone, marca como hecho, edita y termina", async ({ page }) => {
    await entrar(page, "paola");
    // El Dashboard avisa lo que ya toca.
    await expect(page.getByRole("list", { name: "Recordatorios para hoy" })).toContainText(
      "Declaración mensual de Ana Ramírez",
    );
    await page
      .getByRole("navigation", { name: "Menú principal" })
      .getByRole("link", { name: /Recordatorios/ })
      .click();
    await expect(page).toHaveURL(/\/paola\/recordatorios$/);

    const yaToca = page.getByRole("region", { name: "Ya toca" });
    const proximos = page.getByRole("region", { name: "Próximos" });
    const declaracion = page.getByRole("article", { name: "Declaración mensual de Ana Ramírez" });
    await expect(yaToca.getByRole("article")).toHaveCount(1);
    await expect(declaracion.getByRole("link", { name: /Ana Ramírez/ })).toBeVisible();

    // Recordarme después: pasa a Próximos.
    await declaracion.getByRole("button", { name: "Recordarme después" }).click();
    await page.getByRole("button", { name: "En 1 hora" }).click();
    await expect(page.getByText(/^Te lo recuerdo el/)).toBeVisible();
    await expect(proximos.getByRole("article", { name: /Declaración/ })).toContainText("Pospuesto");
    await expect(yaToca).toHaveCount(0);
    await expect(declaracion.getByRole("button", { name: "Hecho" })).toBeVisible();

    // Nuevo: hoy a las 00:00 (ya pasó), cada mes, que insista cada 2 horas.
    await page.getByRole("button", { name: "Nuevo recordatorio" }).click();
    const m = page.getByRole("dialog", { name: "Nuevo recordatorio" });
    await m.getByRole("button", { name: "Guardar" }).click();
    await expect(m.getByText(/Escribe qué te recuerdo/)).toBeVisible();
    await m.getByLabel("¿Qué te recuerdo?").fill("Pagar el internet");
    await m.getByLabel("Cliente frecuente (opcional)").selectOption({ label: "Ana Ramírez" });
    await m.getByLabel("¿Cuándo?").fill(hoyGuatemala());
    await m.getByLabel("Hora").fill("00:00");
    await m.getByLabel("¿Se repite?").selectOption("mes");
    await m.getByLabel(/cada cuánto te aviso/).selectOption("2");
    await m.getByRole("button", { name: "Guardar" }).click();
    await expect(page.getByText("Recordatorio creado")).toBeVisible();
    const internet = page.getByRole("article", { name: "Pagar el internet" });
    await expect(yaToca.getByRole("article", { name: "Pagar el internet" })).toBeVisible();
    await expect(internet).toContainText("Cada mes");
    await expect(internet).toContainText("Te avisa cada 2 horas");

    // Sale en la campanita.
    await page.getByRole("button", { name: /^Notificaciones, \d+ sin leer/ }).click();
    await expect(
      page
        .getByRole("dialog", { name: "Notificaciones" })
        .getByText("Recordatorio: Pagar el internet"),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByRole("heading", { name: "Recordatorios" }).first().click();

    // Hecho: se va al próximo mes.
    await internet.getByRole("button", { name: "Hecho" }).click();
    await expect(page.getByText(/te lo recuerdo otra vez cada mes/)).toBeVisible();
    await expect(proximos.getByRole("article", { name: "Pagar el internet" })).toContainText(
      "Próxima vez",
    );
    // Hasta que llegue la fecha no se puede volver a marcar (no se adelantan los meses).
    await expect(internet.getByRole("button", { name: "Hecho" })).toHaveCount(0);

    // Editar.
    await internet.getByRole("button", { name: "Editar Pagar el internet" }).click();
    const e = page.getByRole("dialog", { name: "Editar recordatorio" });
    await e.getByLabel("¿Qué te recuerdo?").fill("Pagar el internet de la tienda");
    await e.getByRole("button", { name: "Guardar" }).click();
    const editado = page.getByRole("article", { name: "Pagar el internet de la tienda" });
    await expect(editado).toBeVisible();

    // Terminar y eliminar.
    await editado.getByRole("button", { name: /^Terminar/ }).click();
    await page.getByRole("button", { name: "Sí, terminar" }).click();
    await expect(editado).toHaveCount(0);
    await page.getByRole("tab", { name: /Terminados/ }).click();
    const terminado = page.getByRole("article", { name: "Pagar el internet de la tienda" });
    await expect(terminado).toContainText("Terminado el");
    await terminado.getByRole("button", { name: "Eliminar" }).click();
    await page.getByRole("button", { name: "Sí, eliminar" }).click();
    await expect(terminado).toHaveCount(0);
  });

  test("vaciar los terminados de una vez", async ({ page }) => {
    await entrar(page, "oscar");
    await page.goto("/oscar/recordatorios");
    expect((await pedir(page, "POST", "/api/recordatorios/rec-3/terminar")).ok()).toBe(true);
    await page.reload();
    await page.getByRole("tab", { name: /Terminados/ }).click();
    await expect(page.getByRole("article", { name: /cámaras de la Municipalidad/ })).toBeVisible();
    await page.getByRole("button", { name: "Vaciar terminados" }).click();
    await page.getByRole("button", { name: "Sí, vaciar" }).click();
    await expect(page.getByText("Se quitó 1 recordatorio terminado")).toBeVisible();
    await expect(
      page.getByText("Aquí salen los recordatorios terminados del último mes."),
    ).toBeVisible();
  });

  test("Oscar tiene los suyos y sin clientes; el empleado no entra", async ({ page }) => {
    await entrar(page, "oscar");
    await page.goto("/oscar/recordatorios");
    await expect(page.getByRole("article", { name: /cámaras de la Municipalidad/ })).toBeVisible();
    await expect(page.getByRole("article", { name: /Declaración/ })).toHaveCount(0);
    await page.getByRole("button", { name: "Nuevo recordatorio" }).click();
    await expect(page.getByLabel("Cliente frecuente (opcional)")).toHaveCount(0);
    let r = await pedir(page, "POST", "/api/recordatorios/rec-1/hecho");
    expect(r.status()).toBe(409);
    // El de las cámaras ya llegó: Hecho lo pasa a dentro de 15 días; otra vez, ya no (aún no llega).
    r = await pedir(page, "POST", "/api/recordatorios/rec-3/hecho");
    expect(r.ok()).toBe(true);
    r = await pedir(page, "POST", "/api/recordatorios/rec-3/hecho");
    expect(r.status()).toBe(409);
    expect((await r.json()).error).toMatch(/Todavía no llega la fecha/);

    await page.goto("/api/auth/salir");
    await entrar(page, "empleado");
    const n = await pedir(page, "POST", "/api/recordatorios", {
      titulo: "Algo",
      fecha: "2026-12-05",
      hora: "08:00",
      repetir: { unidad: "una_vez", cada: 1 },
      insistirHoras: 24,
    });
    expect(n.status()).toBe(403);
  });
});
