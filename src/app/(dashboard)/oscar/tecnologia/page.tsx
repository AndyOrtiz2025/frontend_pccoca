import type { Metadata } from "next";
import { InventarioAdmin } from "@/components/inventario/InventarioAdmin";
import { datosProductos } from "@/lib/paginas-admin";

export const metadata: Metadata = { title: "Tecnología" };

/** Pantalla 27: productos de Tecnología (precio fijo, costo, margen, stock y códigos de barras). */
export default async function Page() {
  return <InventarioAdmin {...await datosProductos("oscar", "tecnologia")} />;
}
