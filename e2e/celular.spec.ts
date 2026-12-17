import { expect } from "@playwright/test";
import { entrar, test, type Perfil } from "./ayuda";

/**
 * En un celular angosto (360 px) ninguna pantalla debe ser más ancha que la pantalla: si algo se
 * sale (pestañas, botones, tablas), el navegador achica todo y se ve descuadrado. Las rutas con
 * "/@" abren el primer detalle de esa lista.
 */
const RUTAS: Record<Perfil, string[]> = {
  empleado: [
    "/empleado",
    "/empleado/carrito",
    "/empleado/devoluciones",
    "/empleado/pendientes",
    "/empleado/pendientes/@",
    "/empleado/productos/libreria",
    "/empleado/productos/tecnologia",
    "/empleado/productos/varios",
    "/empleado/seguimiento/servicios",
    "/empleado/seguimiento/tramites",
    "/empleado/servicios",
    "/empleado/tramites",
  ],
  paola: [
    "/paola",
    "/paola/caja",
    "/paola/caja/mes",
    "/paola/clientes",
    "/paola/comentarios",
    "/paola/devoluciones",
    "/paola/notas",
    "/paola/notificaciones",
    "/paola/pedidos",
    "/paola/pedidos/nuevo",
    "/paola/pendientes",
    "/paola/perfil",
    "/paola/productos/inventario",
    "/paola/productos/libreria",
    "/paola/productos/varios",
    "/paola/proveedores",
    "/paola/proveedores/@",
    "/paola/clientes/@",
    "/paola/pedidos/@",
    "/paola/pendientes/@",
    "/paola/recordatorios",
    "/paola/reportes",
    "/paola/tramites",
    "/paola/tramites/en-proceso",
    "/paola/tramites/entradas",
  ],
  oscar: [
    "/oscar",
    "/oscar/comentarios",
    "/oscar/devoluciones",
    "/oscar/notas",
    "/oscar/notificaciones",
    "/oscar/perfil",
    "/oscar/recordatorios",
    "/oscar/reportes",
    "/oscar/servicios",
    "/oscar/servicios/en-proceso",
    "/oscar/servicios/entradas",
    "/oscar/tecnologia",
    "/oscar/tecnologia/inventario",
    "/oscar/tecnologia/pedidos",
    "/oscar/tecnologia/pedidos/nuevo",
    "/oscar/tecnologia/proveedores",
    "/oscar/tecnologia/proveedores/@",
    "/oscar/tecnologia/pedidos/@",
    "/oscar/usuarios",
  ],
};

test.use({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true });
test.setTimeout(180_000);

test("sin sesión: elegir perfil, entrar y recuperar contraseña caben en el celular", async ({
  page,
}) => {
  for (const ruta of ["/", "/login/empleado", "/login/paola", "/recuperar"]) {
    await page.goto(ruta);
    await page.waitForLoadState("networkidle");
    expect(await anchoDePagina(page), ruta).toBeLessThanOrEqual(360);
  }
});

for (const perfil of Object.keys(RUTAS) as Perfil[]) {
  test(`${perfil}: todas sus pantallas caben en el celular`, async ({ page }) => {
    await entrar(page, perfil);
    for (let ruta of RUTAS[perfil]) {
      if (ruta.endsWith("/@")) {
        const base = ruta.slice(0, -2);
        await page.goto(base);
        await page.waitForLoadState("networkidle");
        const href = await page.evaluate(
          (b) =>
            Array.from(document.querySelectorAll("a"))
              .map((a) => a.getAttribute("href") ?? "")
              .find(
                (h) => h.startsWith(b + "/") && !h.endsWith("/nuevo") && !h.endsWith("/editar"),
              ),
          base,
        );
        if (!href) continue;
        ruta = href;
      }
      await page.goto(ruta);
      await page.waitForLoadState("networkidle");
      expect(await anchoDePagina(page), ruta).toBeLessThanOrEqual(360);
    }
  });
}

function anchoDePagina(page: import("@playwright/test").Page) {
  return page.evaluate(() => document.documentElement.scrollWidth);
}
