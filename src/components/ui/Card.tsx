import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Tarjeta base: blanca, borde #E5E5E5, radio 6px (sección 7.6). */
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("rounded-md border border-gray-200 bg-white shadow-sm", className)}
      {...props}
    />
  );
}

interface CardHeaderProps {
  title: string;
  actions?: ReactNode;
  className?: string;
}

export function CardHeader({ title, actions, className }: CardHeaderProps) {
  return (
    <div className={cn("flex items-center justify-between gap-3 px-5 pt-5 pb-3", className)}>
      <h3 className="text-body font-semibold text-ink-strong">{title}</h3>
      {actions}
    </div>
  );
}

export function CardBody({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-5 pb-5", className)} {...props} />;
}

/**
 * Franja del título de una sección, en celeste suave, igual en todo el sistema (solo separa
 * visualmente; las letras no cambian). Va en el primer hijo de la tarjeta, por eso redondea solo
 * arriba. La línea de abajo reemplaza la del contenido que sigue (para que no queden dos).
 */
export const ENCABEZADO_SECCION =
  "rounded-t-md border-b border-celeste-borde bg-celeste [&+*]:border-t-0";

/** Igual, para la franja de pestañas de una lista (las pestañas ya traen su línea de abajo). */
export const ENCABEZADO_PESTANAS = "rounded-t-md bg-celeste";
