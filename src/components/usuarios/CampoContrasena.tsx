"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Field, Input } from "@/components/ui";
import { MAX_CONTRASENA } from "@/schemas/usuario.schema";

/** Reglas que se muestran debajo de la contraseña nueva. */
export const REGLAS_CONTRASENA = "De 8 a 24 caracteres, con al menos una letra y un número";

/** Campo de contraseña con botón para ver lo escrito. */
export function CampoContrasena({
  label,
  valor,
  onChange,
  error,
  hint,
  autoComplete = "new-password",
  autoFocus,
}: {
  label: string;
  valor: string;
  onChange: (v: string) => void;
  error?: string;
  hint?: string;
  autoComplete?: "new-password" | "current-password";
  autoFocus?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <Field label={label} error={error} hint={hint}>
      {(id, d) => (
        <div className="relative">
          <Input
            id={id}
            aria-describedby={d}
            type={visible ? "text" : "password"}
            autoComplete={autoComplete}
            autoFocus={autoFocus}
            maxLength={autoComplete === "current-password" ? 72 : MAX_CONTRASENA}
            className="pr-10"
            invalid={!!error}
            value={valor}
            onChange={(e) => onChange(e.target.value)}
          />
          <button
            type="button"
            aria-label={visible ? "Ocultar lo escrito" : "Ver lo escrito"}
            onClick={() => setVisible((v) => !v)}
            className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-ink-muted hover:text-navy-900"
          >
            {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      )}
    </Field>
  );
}
