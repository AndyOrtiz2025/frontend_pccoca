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
 * estilo oscuro (degradado azul marino y cifra en oro), en todo el sistema. En celular van de 2 en
 * 2 (la cuadrícula de cada pantalla) y la tarjeta es más compacta.
 */
export function KpiCard({ label, value, detail, icon, danger, className }: KpiCardProps) {
  return (
    <div
      className={cn(
        "flex min-h-[96px] min-w-0 flex-col justify-between gap-2 rounded-lg bg-grad-hero p-3 text-white sm:min-h-[108px] sm:p-4",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="min-w-0 text-overline font-semibold tracking-[0.06em] break-words text-navy-300 uppercase">
          {label}
        </span>
        {icon && (
          <span
            aria-hidden
            className="hidden size-7 shrink-0 items-center justify-center rounded-sm bg-white/10 text-gold-500 sm:flex [&_svg]:size-4"
          >
            {icon}
          </span>
        )}
      </div>
      <div>
        <div
          className={cn(
            "text-[19px] leading-6 font-semibold tabular sm:text-kpi",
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
