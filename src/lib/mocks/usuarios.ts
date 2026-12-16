import type { UsuarioRegistrado } from "@/types/usuario";

/** "pccoca2026" ya cifrada (sal fija solo para los datos de prueba). */
const DEMO =
  "scrypt$cGNjb2NhLWRlbW8tc2FsIQ==$Quy3e3VagC7CerG1t0UWSkopr1tXehQcwQXEIoSMc6DFqmSgkz3/sbKf68gUi2bA6Ec1xJIpqG34JZVwkccExA==";

const creado = "2026-01-05T15:00:00.000Z";

/** Cuentas de prueba (contraseña de todas: pccoca2026). */
export const USUARIOS_DEMO: UsuarioRegistrado[] = [
  {
    usuario: "carlos",
    nombre: "Carlos",
    rol: "empleado",
    telefono: "5512-3344",
    contrasenaCifrada: DEMO,
    activo: true,
    version: 1,
    creado,
    ultimoIngreso: "2026-11-28T14:02:00.000Z",
  },
  {
    usuario: "ana",
    nombre: "Ana",
    rol: "empleado",
    contrasenaCifrada: DEMO,
    activo: true,
    version: 1,
    creado,
  },
  {
    usuario: "paola",
    nombre: "Paola",
    rol: "paola",
    correo: "paola@pccoca.com",
    contrasenaCifrada: DEMO,
    activo: true,
    version: 1,
    creado,
  },
  {
    usuario: "oscar",
    nombre: "Oscar",
    rol: "oscar",
    correo: "oscar@pccoca.com",
    contrasenaCifrada: DEMO,
    activo: true,
    version: 1,
    creado,
  },
  {
    usuario: "luis",
    nombre: "Luis",
    rol: "empleado",
    contrasenaCifrada: DEMO,
    activo: false,
    version: 1,
    creado: "2026-06-10T15:00:00.000Z",
  },
];
