import type { Metadata } from "next";
import { PaginaDashboardAdmin } from "@/components/dashboard/PaginaDashboardAdmin";

export const metadata: Metadata = { title: "Dashboard" };

/** Dashboard de Oscar: lo del día, avisos y el resumen del día (sección 15.6). */
export default async function Page({ searchParams }: PageProps<"/oscar">) {
  return <PaginaDashboardAdmin rol="oscar" dia={(await searchParams).dia} />;
}
