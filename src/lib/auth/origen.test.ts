import { describe, expect, it } from "vitest";
import { origenEsperado, origenPermitido } from "./origen";

const URL_APP = "http://localhost:3000/api/ventas";
const cab = (h: Record<string, string>) => new Headers(h);

describe("protección CSRF (Origin)", () => {
  it("leer (GET, HEAD, OPTIONS) siempre pasa, venga de donde venga", () => {
    for (const m of ["GET", "head", "OPTIONS"]) {
      expect(origenPermitido(m, cab({ origin: "https://malo.com" }), URL_APP, "")).toBe(true);
    }
  });

  it("cambiar datos desde la propia app pasa", () => {
    for (const m of ["POST", "PATCH", "PUT", "DELETE"]) {
      expect(origenPermitido(m, cab({ origin: "http://localhost:3000" }), URL_APP, "")).toBe(true);
    }
  });

  it("cambiar datos desde otro sitio, o con Origin null, se bloquea", () => {
    expect(origenPermitido("POST", cab({ origin: "https://malo.com" }), URL_APP, "")).toBe(false);
    expect(origenPermitido("DELETE", cab({ origin: "null" }), URL_APP, "")).toBe(false);
    // Mismo host, otro puerto u otro esquema: también es otro origen.
    expect(origenPermitido("POST", cab({ origin: "http://localhost:4000" }), URL_APP, "")).toBe(
      false,
    );
    expect(origenPermitido("POST", cab({ origin: "https://localhost:3000" }), URL_APP, "")).toBe(
      false,
    );
  });

  it("detrás de un proxy manda APP_ORIGIN, no la URL interna", () => {
    const interna = "http://10.0.0.5:3000/api/ventas";
    const pub = "https://pccoca.com";
    expect(origenPermitido("POST", cab({ origin: pub }), interna, pub)).toBe(true);
    expect(origenPermitido("POST", cab({ origin: "http://10.0.0.5:3000" }), interna, pub)).toBe(
      false,
    );
    // Un APP_ORIGIN mal escrito no abre la puerta: se usa la URL de la petición.
    expect(origenEsperado(interna, "javascript:alert(1)")).toBe("http://10.0.0.5:3000");
    expect(origenEsperado(interna, "no-es-url")).toBe("http://10.0.0.5:3000");
  });

  it("sin Origin: decide Sec-Fetch-Site; sin ninguna no es un navegador y pasa", () => {
    expect(origenPermitido("POST", cab({ "sec-fetch-site": "same-origin" }), URL_APP, "")).toBe(
      true,
    );
    expect(origenPermitido("POST", cab({ "sec-fetch-site": "none" }), URL_APP, "")).toBe(true);
    expect(origenPermitido("POST", cab({ "sec-fetch-site": "cross-site" }), URL_APP, "")).toBe(
      false,
    );
    expect(origenPermitido("POST", cab({ "sec-fetch-site": "same-site" }), URL_APP, "")).toBe(
      false,
    );
    expect(origenPermitido("POST", cab({}), URL_APP, "")).toBe(true);
  });
});
