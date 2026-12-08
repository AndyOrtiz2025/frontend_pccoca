import type { ReactNode } from "react";
import { Card, ENCABEZADO_SECCION } from "@/components/ui";
import { cn } from "@/lib/cn";

/** Tarjeta con encabezado (título, detalle y una acción opcional), como en Reportes. */
export function Seccion({
  titulo,
  detalle,
  accion,
  children,
}: {
  titulo: string;
  detalle?: string;
  accion?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card className="min-w-0">
      <div
        className={cn(
          "flex flex-wrap items-start justify-between gap-3 px-5 pt-4 pb-3",
          ENCABEZADO_SECCION,
        )}
      >
        <div>
          <h3 className="text-body font-semibold text-ink-strong">{titulo}</h3>
          {detalle && <p className="text-small text-ink-muted">{detalle}</p>}
        </div>
        {accion}
      </div>
      {children}
    </Card>
  );
}

export function Fila({
  etiqueta,
  valor,
  fuerte,
  nota,
}: {
  etiqueta: ReactNode;
  valor: string;
  fuerte?: boolean;
  nota?: string;
}) {
  return (
    <div
      className={
        fuerte
          ? "flex items-baseline justify-between gap-3 border-t border-gray-200 px-5 py-2.5 font-semibold text-ink-strong"
          : "flex items-baseline justify-between gap-3 px-5 py-2 text-ink"
      }
    >
      <span>
        {etiqueta}
        {nota && <span className="block text-small font-normal text-ink-muted">{nota}</span>}
      </span>
      <span className="tabular">{valor}</span>
    </div>
  );
}

export const Vacio = ({ children }: { children: ReactNode }) => (
  <p className="px-5 pt-3 pb-5 text-body text-ink-muted">{children}</p>
);
