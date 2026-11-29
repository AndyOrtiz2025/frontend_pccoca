import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

interface KpiCardProps {
  label: string;
  value: string;
  detail?: string;
  icon?: ReactNode;
  /** La tarjeta destacada usa el degradado oscuro y la cifra en oro. Máximo una por fila. */
  highlight?: boolean;
  /** Para "Stock bajo" y similares: cifra en rojo. */
  danger?: boolean;
  /** Fondo de color suave para distinguir cada tarjeta (las letras no cambian). */
  tono?: TonoKpi;
  className?: string;
}

export type TonoKpi = "azul" | "morado" | "verde" | "dorado" | "rojo";

/** Fondos claros (no saturados): fondo, borde y el cuadrito del ícono. */
const TONOS: Record<TonoKpi, { caja: string; icono: string }> = {
  azul: { caja: "border-navy-300/50 bg-st-recibido-bg", icono: "bg-white/80 text-navy-900" },
  morado: { caja: "border-st-listo/25 bg-st-listo-bg", icono: "bg-white/80 text-st-listo-text" },
  verde: { caja: "border-stock-ok/25 bg-stock-ok-bg", icono: "bg-white/80 text-stock-ok-text" },
  dorado: { caja: "border-gold-200 bg-gold-50", icono: "bg-white/80 text-gold-text" },
  rojo: { caja: "border-danger-border bg-stock-out-bg", icono: "bg-white/80 text-stock-out-text" },
};

/** Tarjeta KPI (sección 7.6): overline, cifra de 22px y línea de detalle. */
export function KpiCard({
  label,
  value,
  detail,
  icon,
  highlight,
  danger,
  tono,
  className,
}: KpiCardProps) {
  const t = tono ? TONOS[tono] : null;
  return (
    <div
      className={cn(
        "flex min-h-[108px] flex-col justify-between p-4",
        highlight ? "rounded-lg bg-grad-hero text-white" : "rounded-md border shadow-sm",
        !highlight && (t ? t.caja : "border-gray-200 bg-white"),
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className={cn(
            "text-overline font-semibold tracking-[0.06em] uppercase",
            highlight ? "text-navy-300" : "text-ink-muted",
          )}
        >
          {label}
        </span>
        {icon && (
          <span
            aria-hidden
            className={cn(
              "flex size-7 items-center justify-center rounded-sm [&_svg]:size-4",
              highlight ? "bg-white/10 text-gold-500" : (t?.icono ?? "bg-gray-100 text-navy-900"),
            )}
          >
            {icon}
          </span>
        )}
      </div>
      <div>
        <div
          className={cn(
            "text-kpi font-semibold tabular",
            highlight ? "text-gold-500" : danger ? "text-stock-out" : "text-ink-strong",
          )}
        >
          {value}
        </div>
        {detail && (
          <div className={cn("text-small", highlight ? "text-navy-300" : "text-ink-muted")}>
            {detail}
          </div>
        )}
      </div>
    </div>
  );
}
