import { redirect } from "next/navigation";
import { SALIR } from "@/lib/auth/roles";
import { obtenerDashboard } from "@/lib/api-dashboard";
import { obtenerSesion } from "@/lib/auth/server";
import { diaDeGuatemala, formatFechaLarga, saludo } from "@/lib/fechas";
import { DashboardAdmin } from "./DashboardAdmin";

/** Página del dashboard de Paola u Oscar (la misma para los dos, cada quien con sus datos). */
export async function PaginaDashboardAdmin({
  rol,
  dia,
}: {
  rol: "paola" | "oscar";
  dia: string | string[] | undefined;
}) {
  const sesion = await obtenerSesion();
  if (!sesion) redirect(SALIR);
  const ahora = new Date();
  const datos = await obtenerDashboard(rol, typeof dia === "string" ? dia : undefined, ahora);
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
