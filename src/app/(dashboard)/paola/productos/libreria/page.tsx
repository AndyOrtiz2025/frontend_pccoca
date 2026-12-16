import type { Metadata } from "next";
import { InventarioAdmin } from "@/components/inventario/InventarioAdmin";
import { datosProductos } from "@/lib/paginas-admin";

export const metadata: Metadata = { title: "Librería" };

/** Pantalla 15: administración de productos (precios, costos y stock exacto). */
export default async function Page() {
  return <InventarioAdmin {...await datosProductos("paola", "libreria")} />;
}
