import type { Metadata } from "next";
import { PaginaNuevoPedido } from "@/components/paginas/PaginasAdmin";

export const metadata: Metadata = { title: "Nuevo pedido" };

export default async function Page({ searchParams }: PageProps<"/oscar/tecnologia/pedidos/nuevo">) {
  return <PaginaNuevoPedido rol="oscar" proveedor={(await searchParams).proveedor} />;
}
