"use client";

import { useState, type FormEvent } from "react";
import { Check, LoaderCircle, X } from "lucide-react";
import { Button, Field, Textarea } from "@/components/ui";
import { useGuardar } from "@/hooks/useGuardar";
import { pedirApi } from "@/lib/http";

/**
 * Corregir una nota ya guardada (de un proceso o de un cliente). Manda PATCH a `url` con el texto
 * nuevo; si no cambió, solo se cierra. `onListo(true)` cuando se guardó un cambio.
 */
export function EditarNota({
  texto: original,
  url,
  maximo,
  minimo = 1,
  onListo,
}: {
  texto: string;
  url: string;
  maximo: number;
  minimo?: number;
  onListo: (cambio: boolean) => void;
}) {
  const [texto, setTexto] = useState(original);
  const { guardando, error, setError, guardar } = useGuardar();

  async function guardarCambio(e: FormEvent) {
    e.preventDefault();
    if (texto.trim().length < minimo) return setError("Escribe la nota");
    if (texto.trim() === original) return onListo(false);
    const ok = await guardar(() => pedirApi("PATCH", url, { texto }));
    if (ok) onListo(true);
  }

  return (
    <form onSubmit={guardarCambio} noValidate className="flex flex-col gap-2">
      <Field label="Editar nota" error={error ?? undefined}>
        {(fid, desc) => (
          <Textarea
            id={fid}
            aria-describedby={desc}
            rows={2}
            maxLength={maximo}
            value={texto}
            onChange={(e) => {
              setTexto(e.target.value);
              setError(null);
            }}
          />
        )}
      </Field>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => onListo(false)}>
          <X /> Cancelar
        </Button>
        <Button type="submit" disabled={guardando}>
          {guardando ? <LoaderCircle className="animate-spin" /> : <Check />} Guardar
        </Button>
      </div>
    </form>
  );
}
