"use client";

import { Input, Select } from "@/components/ui";
import type { Autorizador } from "@/types/movimiento";

export type AutorizoElegido = "" | Autorizador;

/** "¿Quién autorizó?" (Paola u Oscar) y el motivo: devoluciones fuera de plazo y vales. */
export function CamposAutorizacion({
  por,
  motivo,
  onPor,
  onMotivo,
  ejemplo,
}: {
  por: AutorizoElegido;
  motivo: string;
  onPor: (v: AutorizoElegido) => void;
  onMotivo: (v: string) => void;
  /** Ejemplo del motivo en el campo vacío. */
  ejemplo: string;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-[160px_1fr]">
      <Select
        aria-label="¿Quién autorizó?"
        value={por}
        onChange={(e) => onPor(e.target.value as AutorizoElegido)}
      >
        <option value="">¿Quién autorizó?</option>
        <option value="Paola">Paola</option>
        <option value="Oscar">Oscar</option>
      </Select>
      <Input
        aria-label="Motivo de la autorización"
        maxLength={150}
        placeholder={`Motivo. Ej. ${ejemplo}`}
        value={motivo}
        onChange={(e) => onMotivo(e.target.value)}
      />
    </div>
  );
}
