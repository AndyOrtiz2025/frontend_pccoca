import type { Metadata } from "next";
import { HistorialProcesos } from "@/components/procesos/HistorialProcesos";
import { ProcesosAdmin } from "@/components/procesos/ProcesosAdmin";
import { obtenerHistorial, obtenerProcesos } from "@/lib/api";

export const metadata: Metadata = { title: "Servicios en proceso" };

/** Equipos que Oscar está trabajando y, abajo, el historial de entregados y descartados. */
export default async function Page() {
  const [procesos, historial] = await Promise.all([
    obtenerProcesos("oscar"),
    obtenerHistorial("oscar"),
  ]);
  return (
    <div className="flex flex-col gap-4">
      <ProcesosAdmin procesos={procesos} tipo="servicio" />
      <HistorialProcesos historial={historial} />
    </div>
  );
}
