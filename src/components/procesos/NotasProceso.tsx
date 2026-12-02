"use client";

import { useState, type FormEvent } from "react";
import { LoaderCircle, Send } from "lucide-react";
import { Button, Field, Textarea } from "@/components/ui";
import { useGuardar } from "@/hooks/useGuardar";
import { cn } from "@/lib/cn";
import { formatFechaHora } from "@/lib/fechas";
import { postApi } from "@/lib/http";
import type { EnProceso } from "@/types/proceso";

/**
 * Notas de un trámite o servicio, como una conversación: lo que escriben Paola u Oscar (dorado)
 * y lo que responde el mostrador (azul). Cualquiera de los dos puede agregar una.
 */
export function NotasProceso({
  proceso: p,
  titulo,
  placeholder,
  etiqueta = "Nueva nota",
  onCambio,
}: {
  proceso: EnProceso;
  titulo: string;
  placeholder: string;
  etiqueta?: string;
  onCambio: () => void;
}) {
  const [texto, setTexto] = useState("");
  const { guardando, error, setError, guardar } = useGuardar();

  async function agregar(e: FormEvent) {
    e.preventDefault();
    if (texto.trim().length < 2) return setError("Escribe la nota");
    const ok = await guardar(() =>
      postApi(`/api/procesos/${encodeURIComponent(p.id)}/notas`, { texto }),
    );
    if (!ok) return;
    setTexto("");
    onCambio();
  }

  return (
    <section className="border-t border-gray-200 px-5 py-4">
      <h3 className="mb-2 text-small font-semibold text-ink-strong">{titulo}</h3>
      {p.notas.length > 0 && (
        <ul aria-label={titulo} className="mb-3 flex flex-col gap-2">
          {p.notas.map((n) => (
            <li
              key={`${n.fecha}-${n.texto}`}
              className={cn(
                "rounded-md border px-3 py-2",
                n.delMostrador
                  ? "ml-6 border-celeste-borde bg-celeste text-navy-900"
                  : "mr-6 border-gold-200 bg-gold-100 text-gold-text",
              )}
            >
              <p className="text-body">{n.texto}</p>
              <p className="mt-0.5 text-badge opacity-80">
                {n.autor} · {formatFechaHora(n.fecha)}
              </p>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={agregar} noValidate className="flex flex-col gap-2">
        <Field label={etiqueta} error={error ?? undefined}>
          {(fid, desc) => (
            <Textarea
              id={fid}
              aria-describedby={desc}
              rows={2}
              maxLength={300}
              placeholder={placeholder}
              value={texto}
              onChange={(e) => {
                setTexto(e.target.value);
                setError(null);
              }}
            />
          )}
        </Field>
        <Button type="submit" variant="outline" disabled={guardando} className="self-end">
          {guardando ? <LoaderCircle className="animate-spin" /> : <Send />} Agregar nota
        </Button>
      </form>
    </section>
  );
}
