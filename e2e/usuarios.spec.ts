import { entrar, expect, pedir, test } from "./ayuda";

test.describe("Usuarios, perfil y recuperar contraseña", () => {
  test("Oscar crea un empleado y el empleado entra con su contraseña", async ({
    page,
    browser,
  }) => {
    await entrar(page, "oscar");
    await page.goto("/oscar/usuarios");
    await page.getByRole("button", { name: "Nuevo empleado" }).click();
    const d = page.getByRole("dialog");
    await d.getByLabel("Nombre", { exact: true }).fill("Luis Pérez");
    await d.getByLabel("Nombre", { exact: true }).blur();
    // "luis" ya existe (desactivado): sugiere otro.
    await expect(d.getByLabel("Usuario")).toHaveValue("luis.p");
    await d.getByLabel("Contraseña", { exact: true }).fill("cafe-luna47");
    await d.getByLabel("Confirmar contraseña").fill("cafe-luna48");
    await d.getByRole("button", { name: "Crear empleado" }).click();
    await expect(d.getByText("Las contraseñas no coinciden")).toBeVisible();
    await d.getByLabel("Confirmar contraseña").fill("cafe-luna47");
    await d.getByRole("button", { name: "Crear empleado" }).click();
    await expect(page.getByText("Luis Pérez ya puede entrar como luis.p")).toBeVisible();

    const luis = await (await browser.newContext()).newPage();
    await entrar(luis, "empleado", "luis.p", "cafe-luna47");
    await expect(luis.getByText("Luis Pérez").first()).toBeVisible();
    await luis.context().close();
  });

  test("asignar contraseña nueva saca al empleado; desactivar y eliminar", async ({
    page,
    browser,
  }) => {
    const carlos = await (await browser.newContext()).newPage();
    await entrar(carlos, "empleado");

    await entrar(page, "oscar");
    await page.goto("/oscar/usuarios");
    await page.getByRole("button", { name: "Asignar contraseña a Carlos" }).click();
    const d = page.getByRole("dialog");
    await expect(d.getByLabel("Contraseña actual")).toHaveCount(0);
    await d.getByLabel("Nueva contraseña").fill("nueva2026");
    await d.getByLabel("Confirmar contraseña").fill("nueva2026");
    await d.getByRole("button", { name: "Asignar contraseña" }).click();
    await expect(page.getByText("Contraseña nueva para Carlos")).toBeVisible();

    // La sesión abierta de Carlos ya no vale; entra con la nueva.
    await carlos.reload();
    await expect(carlos).toHaveURL(/\/$|\/login/);
    await entrar(carlos, "empleado", "carlos", "nueva2026");

    // Desactivar: lo saca.
    await page.getByRole("button", { name: "Desactivar a Carlos" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Desactivar" }).click();
    await page.getByRole("tab", { name: /Desactivados/ }).click();
    await expect(page.getByRole("table", { name: "Empleados" })).toContainText("Carlos");
    await carlos.reload();
    await expect(carlos).not.toHaveURL(/\/empleado/);
    await carlos.context().close();

    // Eliminar con la confirmación pedida.
    await page.getByRole("tab", { name: /Activos/ }).click();
    await page.getByRole("button", { name: "Eliminar a Ana" }).click();
    const confirmar = page.getByRole("dialog");
    await expect(confirmar.getByText("¿Está seguro de eliminar a: Ana?")).toBeVisible();
    await confirmar.getByRole("button", { name: "Sí, eliminar" }).click();
    await expect(page.getByText("Ana eliminado")).toBeVisible();
    // Carlos está desactivado y Ana eliminada: no queda nadie activo.
    await expect(page.getByText("No hay empleados en esta vista")).toBeVisible();
  });

  test("Paola recupera su contraseña con el enlace (un solo uso)", async ({ page }) => {
    await page.goto("/login/paola");
    await page.getByRole("link", { name: "¿Olvidaste tu contraseña?" }).click();
    await page.getByLabel("Correo electrónico").fill("paola@pccoca.com");
    await page.getByRole("button", { name: "Enviar enlace" }).click();
    await expect(page.getByText(/Si el correo es válido, te enviamos un mensaje/)).toBeVisible();

    const { enlace } = (await (await page.request.get("/api/e2e/ultimo-enlace")).json()) as {
      enlace: string;
    };
    await page.goto(enlace);
    await page.getByLabel("Nueva contraseña").fill("Paola2027x");
    await page.getByLabel("Confirmar contraseña").fill("Paola2027x");
    await page.getByRole("button", { name: "Guardar contraseña" }).click();
    await expect(page.getByText("Contraseña guardada")).toBeVisible();

    // El mismo enlace ya no sirve.
    await page.goto(enlace);
    await page.getByLabel("Nueva contraseña").fill("Otra2027xx");
    await page.getByLabel("Confirmar contraseña").fill("Otra2027xx");
    await page.getByRole("button", { name: "Guardar contraseña" }).click();
    await expect(page.getByText("El enlace ya no es válido")).toBeVisible();

    await entrar(page, "paola", "paola", "Paola2027x");
  });

  test("reenviar enlace: espera 60 s, da uno nuevo y el anterior deja de servir", async ({
    page,
  }) => {
    await page.clock.install();
    await page.goto("/recuperar");
    await page.getByLabel("Correo electrónico").fill("oscar@pccoca.com");
    await page.getByRole("button", { name: "Enviar enlace" }).click();
    const enlaceDe = async () =>
      ((await (await page.request.get("/api/e2e/ultimo-enlace")).json()) as { enlace: string })
        .enlace;
    const primero = await enlaceDe();

    const reenviar = page.getByRole("button", { name: /Reenviar enlace/ });
    await expect(reenviar).toBeDisabled();
    await expect(reenviar).toHaveText(/en \d+ s/);
    await page.clock.fastForward("01:01");
    await expect(reenviar).toBeEnabled();
    await reenviar.click();
    await expect(page.getByText("Te enviamos un enlace nuevo.")).toBeVisible();
    const segundo = await enlaceDe();
    expect(segundo).not.toBe(primero);

    // El primero ya no sirve; el nuevo sí.
    await page.goto(primero);
    await page.getByLabel("Nueva contraseña").fill("Oscar2027x");
    await page.getByLabel("Confirmar contraseña").fill("Oscar2027x");
    await page.getByRole("button", { name: "Guardar contraseña" }).click();
    await expect(page.getByText("El enlace ya no es válido")).toBeVisible();
    await page.goto(segundo);
    await page.getByLabel("Nueva contraseña").fill("Oscar2027x");
    await page.getByLabel("Confirmar contraseña").fill("Oscar2027x");
    await page.getByRole("button", { name: "Guardar contraseña" }).click();
    await expect(page.getByText("Contraseña guardada")).toBeVisible();
  });

  test("reenviar tiene límite: 3 enlaces cada 15 minutos", async ({ page }) => {
    await page.clock.install();
    await page.goto("/recuperar");
    await page.getByLabel("Correo electrónico").fill("limite@pccoca.com");
    await page.getByRole("button", { name: "Enviar enlace" }).click();
    const reenviar = page.getByRole("button", { name: /Reenviar enlace/ });
    // Antes de adelantar el reloj, que el envío haya terminado (botón en cuenta regresiva).
    const esperarYReenviar = async () => {
      await expect(reenviar).toHaveText(/en \d+ s/);
      await page.clock.fastForward("01:01");
      await expect(reenviar).toBeEnabled();
      await reenviar.click();
    };
    for (let i = 0; i < 2; i++) {
      await esperarYReenviar();
      await expect(page.getByText("Te enviamos un enlace nuevo.")).toBeVisible();
    }
    await esperarYReenviar();
    await expect(page.getByText(/Ya pediste varios enlaces/)).toBeVisible();
  });

  test("un correo que no existe recibe el mismo mensaje", async ({ page }) => {
    await page.goto("/recuperar");
    await page.getByLabel("Correo electrónico").fill("nadie@gmail.com");
    await page.getByRole("button", { name: "Enviar enlace" }).click();
    await expect(page.getByText(/Si el correo es válido, te enviamos un mensaje/)).toBeVisible();
  });

  test("Oscar cambia su contraseña desde Mi perfil", async ({ page }) => {
    await entrar(page, "oscar");
    await page.getByRole("button", { name: /Oscar/ }).last().click();
    await page.getByRole("menuitem", { name: "Mi perfil y contraseña" }).click();
    await page.waitForURL("**/oscar/perfil");
    await expect(page.getByRole("heading", { name: "Mi perfil" })).toBeVisible();
    await page.getByLabel("Contraseña actual").fill("equivocada1");
    await page.getByLabel("Nueva contraseña").fill("Oscar2027x");
    await page.getByLabel("Confirmar contraseña").fill("Oscar2027x");
    await page.getByRole("button", { name: "Cambiar contraseña" }).click();
    await expect(page.getByText("La contraseña actual no es correcta")).toBeVisible();
    await page.getByLabel("Contraseña actual").fill("pccoca2026");
    await page.getByRole("button", { name: "Cambiar contraseña" }).click();
    await expect(page.getByText("Contraseña cambiada")).toBeVisible();
    // Sigue dentro.
    await page.goto("/oscar/usuarios");
    await expect(page).toHaveURL(/\/oscar\/usuarios/);
  });

  test("el empleado no recupera ni administra; Paola no administra usuarios", async ({ page }) => {
    await page.goto("/login/empleado");
    await expect(page.getByText("Pídele a Oscar que te asigne una nueva")).toBeVisible();
    await entrar(page, "empleado");
    expect((await pedir(page, "POST", "/api/usuarios", {})).status()).toBe(403);
    expect((await pedir(page, "PATCH", "/api/perfil", {})).status()).toBe(403);
    await page.goto("/oscar/usuarios");
    await expect(page).not.toHaveURL(/\/oscar\//);
  });
});
