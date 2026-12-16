import type { Metadata } from "next";
import { BandejaEntradas } from "@/components/entradas/BandejaEntradas";
import { obtenerEntradas } from "@/lib/api";

export const metadata: Metadata = { title: "Entradas de servicio técnico" };

/** Lo que el mostrador mandó a Oscar: equipo, falla, accesorios y datos del cliente. */
export default async function Page() {
  const entradas = await obtenerEntradas("oscar");
  return (
    <BandejaEntradas
      entradas={entradas}
      enProcesoHref="/oscar/servicios/en-proceso"
      tipo="servicio"
    />
  );
}
