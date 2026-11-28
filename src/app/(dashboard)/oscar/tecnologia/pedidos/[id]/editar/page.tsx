import type { Metadata } from "next";
import { PaginaEditarPedido } from "@/components/paginas/PaginasAdmin";

export const metadata: Metadata = { title: "Editar pedido" };

export default async function Page({ params }: PageProps<"/oscar/tecnologia/pedidos/[id]/editar">) {
  return <PaginaEditarPedido rol="oscar" id={(await params).id} />;
}
