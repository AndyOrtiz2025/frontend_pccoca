import type { Metadata } from "next";
import { connection } from "next/server";
import { BlockNotas } from "@/components/notas/BlockNotas";
import { obtenerNotas } from "@/lib/api-comentarios";

export const metadata: Metadata = { title: "Block de notas" };

/** Pantalla 25: block de notas de Paola (solo ve las suyas). */
export default async function Page() {
  await connection();
  return <BlockNotas notas={await obtenerNotas("paola")} />;
}
