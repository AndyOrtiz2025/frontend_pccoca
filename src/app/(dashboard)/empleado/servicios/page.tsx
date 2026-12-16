import type { Metadata } from "next";
import { connection } from "next/server";
import { CatalogoServicios } from "@/components/servicios/CatalogoServicios";
import { obtenerServicios } from "@/lib/api";

export const metadata: Metadata = { title: "Servicios Técnicos" };

export default async function Page() {
  // Se arma en cada visita: si no, Next la guardaría al compilar y el catálogo quedaría congelado.
  await connection();
  return <CatalogoServicios servicios={await obtenerServicios("empleado")} />;
}
