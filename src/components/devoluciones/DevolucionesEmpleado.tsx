"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Tabs } from "@/components/ui";
import type { Devolucion } from "@/types/devolucion";
import { FormDevolucion } from "./FormDevolucion";
import { ListaDevoluciones } from "./ListaDevoluciones";

/**
 * Devoluciones del Empleado: "Nueva" para registrar un cambio y "Hechas" para buscar las que
 * ya se hicieron y volver a imprimir su comprobante.
 */
export function DevolucionesEmpleado({ devoluciones }: { devoluciones: Devolucion[] }) {
  const router = useRouter();
  const [pestana, setPestana] = useState<"nueva" | "hechas">("nueva");
  return (
    <div className="flex flex-col gap-4">
      <Tabs
        ariaLabel="Devoluciones"
        value={pestana}
        onChange={setPestana}
        items={[
          { value: "nueva", label: "Nueva devolución" },
          { value: "hechas", label: "Hechas", count: devoluciones.length },
        ]}
      />
      {pestana === "nueva" ? (
        <FormDevolucion onHecha={() => router.refresh()} />
      ) : (
        <ListaDevoluciones devoluciones={devoluciones} compacta />
      )}
    </div>
  );
}
