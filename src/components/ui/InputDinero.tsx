"use client";

import { Input } from "./Input";
import { cn } from "@/lib/cn";

/** Campo de quetzales: "Q" a la izquierda, solo números con hasta 2 decimales (acepta coma). */
export function InputDinero({
  id,
  valor,
  onValor,
  className,
  ...resto
}: {
  id?: string;
  valor: string;
  onValor: (v: string) => void;
  className?: string;
  invalid?: boolean;
  autoFocus?: boolean;
  "aria-describedby"?: string;
}) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-body text-ink-muted">
        Q
      </span>
      <Input
        id={id}
        inputMode="decimal"
        placeholder="0.00"
        value={valor}
        onChange={(e) => {
          const v = e.target.value.replace(",", ".");
          if (/^\d{0,6}(\.\d{0,2})?$/.test(v)) onValor(v);
        }}
        className={cn("pl-7 tabular", className)}
        {...resto}
      />
    </div>
  );
}
