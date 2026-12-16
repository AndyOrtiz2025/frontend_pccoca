import type { Metadata } from "next";
import { connection } from "next/server";
import { ListaUsuarios } from "@/components/usuarios/ListaUsuarios";
import { obtenerEmpleados } from "@/lib/api-usuarios";

export const metadata: Metadata = { title: "Usuarios" };

/** Cuentas de los empleados (solo Oscar). */
export default async function Page() {
  // Último ingreso y estado cambian a cada rato: se arma en cada visita.
  await connection();
  return <ListaUsuarios empleados={await obtenerEmpleados("oscar")} />;
}
