import type { Metadata } from "next";
import { CatalogoServiciosAdmin } from "@/components/servicios/CatalogoServiciosAdmin";
import { obtenerServiciosAdmin } from "@/lib/api-servicios";

export const metadata: Metadata = { title: "Servicios Técnicos" };

/** Pantalla 10 (Oscar): catálogo de servicios técnicos con agregar, editar y desactivar. */
export default async function Page() {
  return <CatalogoServiciosAdmin servicios={await obtenerServiciosAdmin("oscar")} />;
}
