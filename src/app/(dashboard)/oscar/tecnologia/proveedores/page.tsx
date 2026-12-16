import type { Metadata } from "next";
import { PaginaProveedores } from "@/components/paginas/PaginasAdmin";

export const metadata: Metadata = { title: "Proveedores" };

export default function Page() {
  return <PaginaProveedores rol="oscar" />;
}
