import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DashboardAdmin } from "@/components/dashboard/DashboardAdmin";
import { obtenerDashboard } from "@/lib/api-dashboard";
import { obtenerSesion } from "@/lib/auth/server";
import { diaDeGuatemala, formatFechaLarga, saludo } from "@/lib/fechas";

export const metadata: Metadata = { title: "Dashboard" };

/** Dashboard de Paola: lo del día, avisos y el resumen del día (sección 15.6). */
export default async function Page({ searchParams }: PageProps<"/paola">) {
  const sesion = await obtenerSesion();
  if (!sesion) redirect("/");
  const ahora = new Date();
  const { dia } = await searchParams;
  const datos = await obtenerDashboard("paola", typeof dia === "string" ? dia : undefined, ahora);
  // Hoy y los 13 días anteriores para el resumen.
  const dias = Array.from({ length: 14 }, (_, i) =>
    diaDeGuatemala(new Date(ahora.getTime() - i * 86_400_000)),
  );
  return (
    <DashboardAdmin
      datos={datos}
      nombre={sesion.nombre}
      saludo={saludo(ahora)}
      fecha={formatFechaLarga(ahora)}
      dias={dias}
    />
  );
}
