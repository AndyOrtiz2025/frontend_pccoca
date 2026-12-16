import type { Metadata } from "next";
import { HistorialProcesos } from "@/components/procesos/HistorialProcesos";
import { ProcesosAdmin } from "@/components/procesos/ProcesosAdmin";
import { NuevoTramitePaola } from "@/components/tramites/NuevoTramitePaola";
import {
  obtenerHistorial,
  obtenerModulosTramite,
  obtenerProcesos,
  obtenerTramitesAdmin,
} from "@/lib/api";
import { opcionesCatalogo } from "@/lib/reglas/caja";

export const metadata: Metadata = { title: "Trámites en proceso" };

/**
 * Pantalla 21: expedientes activos de Paola y, abajo, el historial de entregados y descartados.
 * "Nuevo trámite": uno que hizo por su cuenta, sin pasar por el mostrador.
 */
export default async function Page() {
  const [procesos, historial, modulos, tramites] = await Promise.all([
    obtenerProcesos("paola"),
    obtenerHistorial("paola"),
    obtenerModulosTramite(),
    obtenerTramitesAdmin("paola"),
  ]);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">
        <NuevoTramitePaola opciones={opcionesCatalogo(modulos, tramites)} />
      </div>
      <ProcesosAdmin procesos={procesos} />
      <HistorialProcesos historial={historial} />
    </div>
  );
}
