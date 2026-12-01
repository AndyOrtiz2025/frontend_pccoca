import type { Metadata } from "next";
import { PaginaDevoluciones } from "@/components/paginas/PaginasAdmin";

export const metadata: Metadata = { title: "Devoluciones" };

export default function Page() {
  return <PaginaDevoluciones rol="paola" />;
}
