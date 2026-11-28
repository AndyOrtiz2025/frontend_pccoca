import type { Metadata } from "next";
import { PaginaDashboardAdmin } from "@/components/dashboard/PaginaDashboardAdmin";

export const metadata: Metadata = { title: "Dashboard" };

/** Dashboard de Paola: lo del día, avisos y el resumen del día (sección 15.6). */
export default async function Page({ searchParams }: PageProps<"/paola">) {
  return <PaginaDashboardAdmin rol="paola" dia={(await searchParams).dia} />;
}
