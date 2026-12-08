import type { Metadata } from "next";
import { connection } from "next/server";
import { CuadreCaja } from "@/components/caja/CuadreCaja";
import { obtenerDiaCaja } from "@/lib/api-caja";
import { diaDeGuatemala } from "@/lib/fechas";
import { diaSchema } from "@/schemas/caja.schema";

export const metadata: Metadata = { title: "Cuadre de caja" };

/** Cuadre de caja del día (solo Paola). `?dia=AAAA-MM-DD` para revisar días anteriores. */
export default async function Page({ searchParams }: PageProps<"/paola/caja">) {
  await connection();
  const hoy = diaDeGuatemala(new Date());
  const pedido = diaSchema.safeParse((await searchParams).dia);
  const dia = pedido.success && pedido.data <= hoy ? pedido.data : hoy;
  return <CuadreCaja dia={await obtenerDiaCaja("paola", dia)} hoy={hoy} />;
}
