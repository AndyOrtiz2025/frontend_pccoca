import { describe, expect, it } from "vitest";
import { etiquetaStock, nivelStock, nombreNivel } from "./stock";

/** Lo que define Paola u Oscar en el producto: bajo con 7 o menos, medio con 20 o menos. */
const alerta = { bajo: 7, medio: 20 };

describe("nivelStock (semáforo que define Paola u Oscar)", () => {
  it("alto (verde) con más del medio", () => {
    expect(nivelStock(21, alerta)).toBe("ok");
  });

  it("medio (naranja) con el medio o menos", () => {
    expect(nivelStock(20, alerta)).toBe("bajo");
    expect(nivelStock(8, alerta)).toBe("bajo");
  });

  it("bajo (rojo) con el bajo o menos, y agotado", () => {
    expect(nivelStock(7, alerta)).toBe("critico");
    expect(nivelStock(1, alerta)).toBe("critico");
    expect(nivelStock(0, alerta)).toBe("critico");
    expect(nivelStock(0, { bajo: 0, medio: 3 })).toBe("critico");
  });
});

describe("textos del semáforo", () => {
  it("empleado: no revela la cantidad exacta", () => {
    expect(etiquetaStock("ok", 80)).toBe("Disponible");
    expect(etiquetaStock("bajo", 30)).toBe("Stock medio");
    expect(etiquetaStock("critico", 3)).toBe("Stock bajo");
    expect(etiquetaStock("critico", 0)).toBe("Agotado");
  });

  it("Paola y Oscar: Alto, Medio, Bajo o Agotado", () => {
    expect(nombreNivel("ok", 50)).toBe("Alto");
    expect(nombreNivel("bajo", 10)).toBe("Medio");
    expect(nombreNivel("critico", 3)).toBe("Bajo");
    expect(nombreNivel("critico", 0)).toBe("Agotado");
  });
});
