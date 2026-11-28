import type { Metadata } from "next";
import { PaginaNuevoPedido } from "@/components/paginas/PaginasAdmin";

export const metadata: Metadata = { title: "Nuevo pedido" };

export default async function Page({ searchParams }: PageProps<"/paola/pedidos/nuevo">) {
  return <PaginaNuevoPedido rol="paola" proveedor={(await searchParams).proveedor} />;
}
