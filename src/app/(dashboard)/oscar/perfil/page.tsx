import type { Metadata } from "next";
import { PaginaPerfil } from "@/components/usuarios/PaginaPerfil";

export const metadata: Metadata = { title: "Mi perfil" };

export default function Page() {
  return <PaginaPerfil />;
}
