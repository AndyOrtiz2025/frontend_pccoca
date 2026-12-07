import type { Metadata } from "next";
import { connection } from "next/server";
import { ResumenMesCaja } from "@/components/caja/ResumenMesCaja";
import { obtenerMesCaja } from "@/lib/api-caja";
import { mesDe, ultimosMeses } from "@/lib/reglas/reportes";
import { mesSchema } from "@/schemas/reporte.schema";

export const metadata: Metadata = { title: "Cuadre del mes" };

/** Resumen del mes de los cuadres de caja (solo Paola). */
export default async function Page({ searchParams }: PageProps<"/paola/caja/mes">) {
  await connection();
  const actual = mesDe(new Date());
  const pedido = mesSchema.safeParse((await searchParams).mes);
  const mes = pedido.success && pedido.data <= actual ? pedido.data : actual;
  return <ResumenMesCaja mes={await obtenerMesCaja("paola", mes)} meses={ultimosMeses(actual)} />;
}
