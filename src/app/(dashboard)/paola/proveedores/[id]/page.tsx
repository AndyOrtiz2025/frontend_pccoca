import type { Metadata } from "next";
import { PaginaProveedor } from "@/components/paginas/PaginasAdmin";

export const metadata: Metadata = { title: "Proveedor" };

export default async function Page({ params }: PageProps<"/paola/proveedores/[id]">) {
  return <PaginaProveedor rol="paola" id={(await params).id} />;
}
