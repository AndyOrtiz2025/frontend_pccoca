import type { Metadata } from "next";
import { connection } from "next/server";
import { DevolucionesEmpleado } from "@/components/devoluciones/DevolucionesEmpleado";
import { obtenerDevoluciones } from "@/lib/api";

export const metadata: Metadata = { title: "Devoluciones" };

/** Devolución de un cliente (con o sin comprobante) y las que ya se hicieron. */
export default async function Page() {
  await connection();
  return <DevolucionesEmpleado devoluciones={await obtenerDevoluciones("empleado")} />;
}
