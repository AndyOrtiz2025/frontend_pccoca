import type { Metadata } from "next";
import { PaginaInventario } from "@/components/paginas/PaginasAdmin";

export const metadata: Metadata = { title: "Inventario" };

export default function Page() {
  return <PaginaInventario rol="paola" />;
}
