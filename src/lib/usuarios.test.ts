import { beforeEach, describe, expect, it } from "vitest";
import {
  asignarContrasena,
  autenticar,
  cambiarActivoEmpleado,
  cambiarMiContrasena,
  cambiarMiFoto,
  crearEmpleado,
  editarEmpleado,
  editarPerfil,
  eliminarEmpleado,
  obtenerEmpleados,
  obtenerPerfil,
  quitarMiFoto,
  restablecerConToken,
  sesionVigente,
  solicitarRestablecer,
  sugerirUsuario,
} from "@/lib/datos/mock/api-usuarios";
import { cifrarContrasena, verificarContrasena } from "./auth/contrasenas";
import { almacen, reiniciarAlmacen } from "./mocks/store";
import {
  asignarContrasenaSchema,
  cambiarContrasenaSchema,
  contrasenaSchema,
  crearEmpleadoSchema,
  perfilSchema,
  restablecerSchema,
} from "@/schemas/usuario.schema";
import { ReglaNegocioError, SinPermisoError } from "@/lib/errores";

beforeEach(() => reiniciarAlmacen());

const nuevo = {
  nombre: "Luis Pérez",
  usuario: "luis.p",
  nueva: "cafe-luna47",
  confirmar: "cafe-luna47",
};

describe("contraseñas", () => {
  it("se guardan cifradas y con sal distinta", () => {
    const a = cifrarContrasena("clave2026");
    const b = cifrarContrasena("clave2026");
    expect(a).not.toContain("clave2026");
    expect(a).not.toBe(b);
    expect(verificarContrasena("clave2026", a)).toBe(true);
    expect(verificarContrasena("clave2027", a)).toBe(false);
    expect(verificarContrasena("clave2026", "md5$basura")).toBe(false);
  });

  it("reglas: 8 a 24, letra y número, sin espacios a los lados", () => {
    const ok = (v: string) => contrasenaSchema.safeParse(v).success;
    expect(ok("clave2026")).toBe(true);
    expect(ok("Ñandú2026")).toBe(true);
    expect(ok("corta1")).toBe(false);
    expect(ok("a1".repeat(13))).toBe(false); // 26
    expect(ok("solamenteletras")).toBe(false);
    expect(ok("12345678")).toBe(false);
    expect(ok(" clave2026")).toBe(false);
  });

  it("la confirmación debe coincidir", () => {
    const r = asignarContrasenaSchema.safeParse({ nueva: "clave2026", confirmar: "clave2027" });
    expect(r.error?.issues[0]).toMatchObject({
      path: ["confirmar"],
      message: "Las contraseñas no coinciden",
    });
    expect(
      cambiarContrasenaSchema.safeParse({ actual: "", nueva: "clave2026", confirmar: "clave2026" })
        .success,
    ).toBe(false);
    expect(
      restablecerSchema.safeParse({ token: "corto", nueva: "clave2026", confirmar: "clave2026" })
        .success,
    ).toBe(false);
  });

  it("datos del empleado y del perfil", () => {
    const r = crearEmpleadoSchema.safeParse({
      ...nuevo,
      usuario: " Luis.P ",
      telefono: "54128890",
    });
    expect(r.success && [r.data.usuario, r.data.telefono]).toEqual(["luis.p", "5412-8890"]);
    expect(crearEmpleadoSchema.safeParse({ ...nuevo, usuario: "luis pérez" }).success).toBe(false);
    expect(crearEmpleadoSchema.safeParse({ ...nuevo, telefono: "5412" }).success).toBe(false);
    expect(
      perfilSchema.safeParse({ nombre: "Paola", correo: "PAOLA@pccoca.com" }).data?.correo,
    ).toBe("paola@pccoca.com");
  });
});

describe("entrar y sesiones", () => {
  it("valida usuario, contraseña y perfil; guarda el último ingreso", () => {
    const ahora = new Date("2026-11-28T18:00:00Z");
    expect(autenticar("empleado", "Carlos", "pccoca2026", ahora)).toMatchObject({
      usuario: "carlos",
      rol: "empleado",
      version: 1,
    });
    expect(almacen().usuarios.find((u) => u.usuario === "carlos")?.ultimoIngreso).toBe(
      ahora.toISOString(),
    );
    expect(autenticar("paola", "carlos", "pccoca2026")).toBeNull();
    expect(autenticar("empleado", "carlos", "otra")).toBeNull();
    expect(autenticar("empleado", "nadie", "pccoca2026")).toBeNull();
    // Luis está desactivado.
    expect(autenticar("empleado", "luis", "pccoca2026")).toBeNull();
  });

  it("la sesión deja de valer si lo desactivan, eliminan o le cambian la contraseña", async () => {
    const s = autenticar("empleado", "carlos", "pccoca2026")!;
    expect(sesionVigente(s)).toEqual(s);
    await editarEmpleado("oscar", "carlos", { nombre: "Carlos López" });
    expect(sesionVigente(s)?.nombre).toBe("Carlos López");
    await asignarContrasena("oscar", "carlos", "nueva2026");
    expect(sesionVigente(s)).toBeNull();
    const s2 = autenticar("empleado", "carlos", "nueva2026")!;
    await cambiarActivoEmpleado("oscar", "carlos", false);
    expect(sesionVigente(s2)).toBeNull();
    await cambiarActivoEmpleado("oscar", "carlos", true);
    const s3 = autenticar("empleado", "carlos", "nueva2026")!;
    await eliminarEmpleado("oscar", "carlos");
    expect(sesionVigente(s3)).toBeNull();
    expect(sesionVigente({ ...s3, rol: "paola" })).toBeNull();
  });
});

describe("usuarios (solo Oscar)", () => {
  it("solo Oscar y solo empleados", async () => {
    for (const rol of ["paola", "empleado"] as const) {
      await expect(obtenerEmpleados(rol)).rejects.toBeInstanceOf(SinPermisoError);
      await expect(crearEmpleado(rol, crearEmpleadoSchema.parse(nuevo))).rejects.toBeInstanceOf(
        SinPermisoError,
      );
    }
    const lista = await obtenerEmpleados("oscar");
    expect(lista.map((u) => u.usuario)).toEqual(["ana", "carlos", "luis"]);
    expect(JSON.stringify(lista)).not.toMatch(/contrasena|scrypt/);
    // No puede tocar a Paola ni a sí mismo desde aquí.
    await expect(asignarContrasena("oscar", "paola", "clave2026")).rejects.toThrow(/no existe/);
    await expect(eliminarEmpleado("oscar", "oscar")).rejects.toThrow(/no existe/);
  });

  it("crear: entra con su contraseña; el usuario no se repite", async () => {
    const u = await crearEmpleado("oscar", crearEmpleadoSchema.parse(nuevo));
    expect(u).toMatchObject({ usuario: "luis.p", nombre: "Luis Pérez", activo: true });
    expect(autenticar("empleado", "luis.p", "cafe-luna47")).not.toBeNull();
    await expect(crearEmpleado("oscar", crearEmpleadoSchema.parse(nuevo))).rejects.toThrow(
      /ya existe/,
    );
  });

  it("sugiere un usuario libre", async () => {
    expect(sugerirUsuario("Mario Pérez")).toBe("mario");
    expect(sugerirUsuario("Carlos López")).toBe("carlos.l");
    expect(sugerirUsuario("Luis")).toBe("luis2");
    expect(sugerirUsuario("")).toBe("empleado");
    expect(sugerirUsuario("Al")).toBe("al2");
    await crearEmpleado("oscar", crearEmpleadoSchema.parse({ ...nuevo, usuario: "carlos.l" }));
    expect(sugerirUsuario("Carlos López")).toBe("carlos.lo");
  });

  it("eliminar: no entra más y su usuario queda reservado", async () => {
    await eliminarEmpleado("oscar", "ana");
    expect(autenticar("empleado", "ana", "pccoca2026")).toBeNull();
    expect((await obtenerEmpleados("oscar")).some((u) => u.usuario === "ana")).toBe(false);
    await expect(
      crearEmpleado("oscar", crearEmpleadoSchema.parse({ ...nuevo, usuario: "ana" })),
    ).rejects.toThrow(/eliminado/);
    expect(sugerirUsuario("Ana Ruiz")).toBe("ana.r");
    await expect(eliminarEmpleado("oscar", "ana")).rejects.toBeInstanceOf(ReglaNegocioError);
  });

  it("desactivar dos veces no cambia nada", async () => {
    await cambiarActivoEmpleado("oscar", "luis", false);
    expect(almacen().usuarios.find((u) => u.usuario === "luis")?.version).toBe(1);
  });
});

describe("mi perfil (Paola y Oscar)", () => {
  const paola = { usuario: "paola", nombre: "Paola", rol: "paola" as const, version: 1 };

  const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

  it("foto: se pone, sale en la sesión, al cambiarla se borra la anterior y se puede quitar", async () => {
    const primera = (await cambiarMiFoto(paola, PNG)).fotoUrl;
    expect(primera).toMatch(/^\/api\/imagenes\/IMG-/);
    expect(sesionVigente(paola)?.fotoUrl).toBe(primera);
    expect((await obtenerPerfil(paola)).fotoUrl).toBe(primera);

    const segunda = (await cambiarMiFoto(paola, PNG)).fotoUrl;
    expect(segunda).not.toBe(primera);
    expect(almacen().imagenes.size).toBe(1);

    expect((await quitarMiFoto(paola)).fotoUrl).toBeUndefined();
    expect(almacen().imagenes.size).toBe(0);
    expect(sesionVigente(paola)?.fotoUrl).toBeUndefined();
  });

  it("foto: solo JPG, PNG o WebP de hasta 2 MB, y el empleado no tiene", async () => {
    await expect(cambiarMiFoto(paola, new TextEncoder().encode("hola"))).rejects.toThrow(
      "La foto debe ser JPG, PNG o WebP",
    );
    const grande = new Uint8Array(2 * 1024 * 1024 + 1);
    grande.set(PNG);
    await expect(cambiarMiFoto(paola, grande)).rejects.toThrow("La foto pesa más de 2 MB");
    const carlos = { usuario: "carlos", nombre: "Carlos", rol: "empleado" as const, version: 1 };
    await expect(cambiarMiFoto(carlos, PNG)).rejects.toBeInstanceOf(SinPermisoError);
  });

  it("ver y editar sus datos; el correo no se repite", async () => {
    expect((await obtenerPerfil(paola)).correo).toBe("paola@pccoca.com");
    await editarPerfil(paola, {
      nombre: "Paola R.",
      correo: "pao@gmail.com",
      telefono: "5555-0000",
    });
    expect(await obtenerPerfil(paola)).toMatchObject({
      nombre: "Paola R.",
      correo: "pao@gmail.com",
    });
    await expect(
      editarPerfil(paola, { nombre: "Paola", correo: "oscar@pccoca.com" }),
    ).rejects.toThrow(/otra cuenta/);
    await expect(
      obtenerPerfil({ usuario: "carlos", nombre: "Carlos", rol: "empleado" }),
    ).rejects.toBeInstanceOf(SinPermisoError);
  });

  it("cambiar contraseña pide la actual y renueva la sesión", async () => {
    await expect(cambiarMiContrasena(paola, "otra", "nueva2026")).rejects.toThrow(
      /actual no es correcta/,
    );
    await expect(cambiarMiContrasena(paola, "pccoca2026", "pccoca2026")).rejects.toThrow(
      /distinta/,
    );
    const nueva = await cambiarMiContrasena(paola, "pccoca2026", "nueva2026");
    expect(nueva.version).toBe(2);
    expect(sesionVigente(paola)).toBeNull();
    expect(sesionVigente(nueva)).not.toBeNull();
    expect(autenticar("paola", "paola", "nueva2026")).not.toBeNull();
  });
});

describe("olvidé mi contraseña", () => {
  const ahora = new Date("2026-11-28T18:00:00Z");

  it("solo Paola y Oscar reciben enlace; para lo demás no hay token", () => {
    expect(solicitarRestablecer("PAOLA@pccoca.com", ahora)).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(solicitarRestablecer("nadie@pccoca.com", ahora)).toBeNull();
    // Solo se guarda el hash, nunca el token.
    const t = solicitarRestablecer("oscar@pccoca.com", ahora)!;
    expect(JSON.stringify(almacen().tokensRestablecer)).not.toContain(t);
  });

  it("un solo uso, vence en 30 minutos y pedir otro anula el anterior", () => {
    const t1 = solicitarRestablecer("paola@pccoca.com", ahora)!;
    const t2 = solicitarRestablecer("paola@pccoca.com", ahora)!;
    expect(() => restablecerConToken(t1, "nueva2026", ahora)).toThrow(/ya no es válido/);
    restablecerConToken(t2, "nueva2026", new Date(ahora.getTime() + 29 * 60_000));
    expect(autenticar("paola", "paola", "nueva2026")).not.toBeNull();
    expect(() => restablecerConToken(t2, "otra2026x", ahora)).toThrow(/ya no es válido/);
    const t3 = solicitarRestablecer("paola@pccoca.com", ahora)!;
    expect(() =>
      restablecerConToken(t3, "otra2026x", new Date(ahora.getTime() + 31 * 60_000)),
    ).toThrow(/ya no es válido/);
    expect(() => restablecerConToken("inventado", "otra2026x", ahora)).toThrow(/ya no es válido/);
  });
});
