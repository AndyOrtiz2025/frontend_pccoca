import type { Metadata } from "next";
import { PaginaPedido } from "@/components/paginas/PaginasAdmin";

export const metadata: Metadata = { title: "Pedido" };

export default async function Page({ params }: PageProps<"/oscar/tecnologia/pedidos/[id]">) {
  return <PaginaPedido rol="oscar" id={(await params).id} />;
}
