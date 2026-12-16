import type { Metadata } from "next";
import { InventarioAdmin } from "@/components/inventario/InventarioAdmin";
import { datosProductos } from "@/lib/paginas-admin";

export const metadata: Metadata = { title: "Productos Varios" };

/** Pantalla 15: administración de productos (precios, costos y stock exacto). */
export default async function Page() {
  return <InventarioAdmin {...await datosProductos("paola", "varios")} />;
}
