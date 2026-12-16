import type { Metadata } from "next";
import { PaginaPedidos } from "@/components/paginas/PaginasAdmin";

export const metadata: Metadata = { title: "Pedidos" };

export default function Page() {
  return <PaginaPedidos rol="paola" />;
}
