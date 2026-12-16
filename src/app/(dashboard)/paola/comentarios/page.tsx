import type { Metadata } from "next";
import { connection } from "next/server";
import { BandejaComentarios } from "@/components/comentarios/BandejaComentarios";
import { obtenerBandejaComentarios } from "@/lib/api-comentarios";

export const metadata: Metadata = { title: "Comentarios" };

/** Pantalla 24: comentarios de los empleados para Paola. */
export default async function Page() {
  await connection();
  return <BandejaComentarios comentarios={await obtenerBandejaComentarios("paola")} />;
}
