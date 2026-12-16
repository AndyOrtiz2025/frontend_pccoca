import type { Metadata } from "next";
import { PaginaProveedor } from "@/components/paginas/PaginasAdmin";

export const metadata: Metadata = { title: "Proveedor" };

export default async function Page({ params }: PageProps<"/oscar/tecnologia/proveedores/[id]">) {
  return <PaginaProveedor rol="oscar" id={(await params).id} />;
}
