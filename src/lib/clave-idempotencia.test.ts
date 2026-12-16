import { describe, expect, it } from "vitest";
import { crearClaves, nuevaClave } from "./clave-idempotencia";

describe("claves de idempotencia en la pantalla", () => {
  it("son UUID v4 y no se repiten", () => {
    const claves = new Set(Array.from({ length: 200 }, nuevaClave));
    expect(claves.size).toBe(200);
    for (const c of claves) {
      expect(c).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    }
  });

  it("misma clave mientras los datos no cambien; nueva si cambian o si ya se registró", () => {
    let n = 0;
    const claves = crearClaves(() => `clave-${++n}`);
    expect(claves.para({ total: 10 })).toBe("clave-1");
    expect(claves.para({ total: 10 })).toBe("clave-1"); // doble clic / reintento
    expect(claves.para({ total: 12 })).toBe("clave-2"); // cambió el carrito
    claves.olvidar(); // la venta salió bien
    expect(claves.para({ total: 12 })).toBe("clave-3"); // otra venta igual es otra venta
  });
});
