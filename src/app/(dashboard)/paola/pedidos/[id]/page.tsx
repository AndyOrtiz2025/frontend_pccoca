import type { Metadata } from "next";
import { PaginaPedido } from "@/components/paginas/PaginasAdmin";

export const metadata: Metadata = { title: "Pedido" };

export default async function Page({ params }: PageProps<"/paola/pedidos/[id]">) {
  return <PaginaPedido rol="paola" id={(await params).id} />;
}
