import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

interface KpiCardProps {
  label: string;
  value: string;
  detail?: string;
  icon?: ReactNode;
  /** Para "Stock bajo" y similares: cifra en rojo claro. */
  danger?: boolean;
  className?: string;
}

/**
 * Tarjeta KPI (sección 7.6): overline, cifra de 22px y línea de detalle. Todas con el mismo
 * estilo oscuro (degradado azul marino y cifra en oro), en todo el sistema.
 */
export function KpiCard({ label, value, detail, icon, danger, className }: KpiCardProps) {
  return (
    <div
      className={cn(
        "flex min-h-[108px] flex-col justify-between rounded-lg bg-grad-hero p-4 text-white",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-overline font-semibold tracking-[0.06em] text-navy-300 uppercase">
          {label}
        </span>
        {icon && (
          <span
            aria-hidden
            className="flex size-7 items-center justify-center rounded-sm bg-white/10 text-gold-500 [&_svg]:size-4"
          >
            {icon}
          </span>
        )}
      </div>
      <div>
        <div
          className={cn(
            "text-kpi font-semibold tabular",
            danger ? "text-stock-out-claro" : "text-gold-500",
          )}
        >
          {value}
        </div>
        {detail && <div className="text-small text-navy-300">{detail}</div>}
      </div>
    </div>
  );
}
