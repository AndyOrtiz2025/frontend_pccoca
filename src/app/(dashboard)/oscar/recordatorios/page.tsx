import type { Metadata } from "next";
import { RecordatoriosDe } from "@/components/recordatorios/RecordatoriosDe";

export const metadata: Metadata = { title: "Recordatorios" };

export default function Page() {
  return <RecordatoriosDe rol="oscar" />;
}
