import Link from "next/link";
import { Undo2 } from "lucide-react";
import { KpiCard } from "@/components/ui";
import { formatQ } from "@/lib/format";
import type { DevolucionesHoy } from "@/types/dashboard";

/** Tarjeta "Devoluciones de hoy" (Empleado, Paola y Oscar): lleva a Devoluciones. */
export function KpiDevolucionesHoy({ href, datos }: { href: string; datos: DevolucionesHoy }) {
  return (
    <Link href={href} className="block">
      <KpiCard
        label="Devoluciones de hoy"
        value={String(datos.cantidad)}
        detail={datos.cantidad === 0 ? "Ninguna hoy" : `${formatQ(datos.valor)} en saldo a favor`}
        icon={<Undo2 />}
        className="h-full hover:border-navy-300"
      />
    </Link>
  );
}
