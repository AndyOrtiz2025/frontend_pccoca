import { describe, expect, it } from "vitest";
import type { Comprobante } from "@/types/movimiento";
import {
  fechaComprobante,
  formatoNumeroComprobante,
  leerNumeroComprobante,
  nombreArchivoComprobante,
  nombreLinea,
  siguienteNumeroComprobante,
  totalArticulos,
} from "./comprobante";

const c: Comprobante = {
  id: "V-3f2a9c1b-0000-4000-8000-000000000000",
  numero: "000245",
  fecha: "2026-11-27T16:47:00Z", // 10:47 a. m. en Guatemala
  atendio: "Carlos",
  usuario: "carlos",
  total: 53,
  lineas: [
    {
      codigo: "A",
      nombre: "Cuaderno",
      presentacion: "unidad",
      cantidad: 3,
      precioUnitario: 15,
      subtotal: 45,
    },
    {
      codigo: "B",
      nombre: "Hojas",
      presentacion: "paquete",
      cantidad: 1,
      precioUnitario: 8,
      subtotal: 8,
    },
  ],
};

describe("comprobante", () => {
  it("nombre de archivo con el número y la hora de Guatemala", () => {
    expect(nombreArchivoComprobante(c)).toBe("comprobante-pc-coca-2026-11-27-1047-000245.pdf");
    expect(fechaComprobante(c)).toMatch(/27\/11\/2026.*10:47/);
  });

  it("la venta de las 11:59 p. m. lleva la fecha de ese día en el archivo", () => {
    expect(nombreArchivoComprobante({ ...c, fecha: "2026-11-28T05:59:00Z" })).toContain(
      "2026-11-27-2359",
    );
  });

  it("presentación y total de artículos", () => {
    expect(nombreLinea(c.lineas[1]!)).toBe("Hojas (paquete)");
    expect(totalArticulos(c)).toBe(4);
  });

  describe("número correlativo", () => {
    it("se muestra con 6 dígitos y crece si pasa de 999999", () => {
      expect(formatoNumeroComprobante(1)).toBe("000001");
      expect(formatoNumeroComprobante(245)).toBe("000245");
      expect(formatoNumeroComprobante(999999)).toBe("999999");
      expect(formatoNumeroComprobante(1000000)).toBe("1000000");
    });

    it("se encuentra escrito con o sin ceros y con 'No.'", () => {
      for (const escrito of ["245", "000245", "No. 000245", "no.245", " NO 245 ", "0245"]) {
        expect(leerNumeroComprobante(escrito)).toBe("000245");
      }
    });

    it("lo que no es un número no busca nada", () => {
      for (const escrito of ["", "No.", "0", "000000", "3F2A9C1B", "24 5", "-245", "12.5"]) {
        expect(leerNumeroComprobante(escrito)).toBeNull();
      }
    });

    it("el siguiente sube de uno en uno y nunca repite uno que ya existe", () => {
      expect(siguienteNumeroComprobante(0, new Set())).toBe(1);
      expect(siguienteNumeroComprobante(9, new Set(["000009"]))).toBe(10);
      expect(siguienteNumeroComprobante(9, new Set(["000010", "000011"]))).toBe(12);
    });
  });
});
