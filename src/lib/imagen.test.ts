import { describe, expect, it } from "vitest";
import { imagenSegura } from "./imagen";

describe("imagenSegura", () => {
  it("deja pasar las fotos del sistema y la vista previa del formulario", () => {
    expect(imagenSegura("/api/imagenes/0b6f3c1e-1111-2222-3333-444455556666")).toBe(
      "/api/imagenes/0b6f3c1e-1111-2222-3333-444455556666",
    );
    expect(imagenSegura("blob:http://localhost:3000/1b2c-3d4e")).toBe(
      "blob:http://localhost:3000/1b2c-3d4e",
    );
  });

  it("ignora cualquier otra dirección", () => {
    expect(imagenSegura(undefined)).toBeUndefined();
    expect(imagenSegura("")).toBeUndefined();
    expect(imagenSegura("javascript:alert(1)")).toBeUndefined();
    expect(imagenSegura("https://otro-sitio.com/x.png")).toBeUndefined();
    expect(imagenSegura("/api/imagenes/../auth/me")).toBeUndefined();
    expect(imagenSegura("data:text/html,<script>")).toBeUndefined();
  });
});
