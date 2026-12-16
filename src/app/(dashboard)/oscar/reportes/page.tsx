import type { Metadata } from "next";
import { connection } from "next/server";
import { ReporteVista } from "@/components/reportes/ReporteVista";
import { obtenerReporte } from "@/lib/api-reportes";
import { mesDe, ultimosMeses } from "@/lib/reglas/reportes";
import { mesSchema } from "@/schemas/reporte.schema";

export const metadata: Metadata = { title: "Reportes mensuales" };

/** Pantalla 23: reporte del mes de Oscar. */
export default async function Page({ searchParams }: PageProps<"/oscar/reportes">) {
  await connection();
  const actual = mesDe(new Date());
  const pedido = mesSchema.safeParse((await searchParams).mes);
  // Un mes inválido o que todavía no llega muestra el actual.
  const mes = pedido.success && pedido.data <= actual ? pedido.data : actual;
  return (
    <ReporteVista
      reporte={await obtenerReporte("oscar", mes)}
      meses={ultimosMeses(actual)}
      base="/oscar/reportes"
    />
  );
}
