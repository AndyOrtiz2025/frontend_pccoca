import type { Metadata } from "next";
import { PaginaEditarPedido } from "@/components/paginas/PaginasAdmin";

export const metadata: Metadata = { title: "Editar pedido" };

export default async function Page({ params }: PageProps<"/paola/pedidos/[id]/editar">) {
  return <PaginaEditarPedido rol="paola" id={(await params).id} />;
}
