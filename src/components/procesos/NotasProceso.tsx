"use client";

import { useState, type FormEvent } from "react";
import { Check, LoaderCircle, Pencil, Send, X } from "lucide-react";
import { useShellOpcional } from "@/components/layout/ShellContext";
import { Button, Field, Textarea } from "@/components/ui";
import { useGuardar } from "@/hooks/useGuardar";
import { cn } from "@/lib/cn";
import { formatFechaHora } from "@/lib/fechas";
import { pedirApi, postApi } from "@/lib/http";
import type { EnProceso, NotaProceso } from "@/types/proceso";

/**
 * Notas de un trámite o servicio, como una conversación: lo que escriben Paola u Oscar (dorado)
 * y lo que responde el mostrador (azul). Cada nota se manda con "Enviar" y cada quien puede
 * corregir las suyas (quedan marcadas como editadas).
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
  const login = useShellOpcional()?.usuario.login;
  const [texto, setTexto] = useState("");
  const [enviada, setEnviada] = useState(false);
  const [editando, setEditando] = useState<string | null>(null);
  const { guardando, error, setError, guardar } = useGuardar();
  const url = `/api/procesos/${encodeURIComponent(p.id)}/notas`;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setEnviada(false);
    if (texto.trim().length < 2) return setError("Escribe la nota");
    const ok = await guardar(() => postApi(url, { texto }));
    // Si falla, el texto se queda escrito para volver a intentar.
    if (!ok) return;
    setTexto("");
    setEnviada(true);
    onCambio();
  }

  return (
    <section className="border-t border-gray-200 px-5 py-4">
      <h3 className="mb-2 text-small font-semibold text-ink-strong">{titulo}</h3>
      {p.notas.length > 0 && (
        <ul aria-label={titulo} className="mb-3 flex flex-col gap-2">
          {p.notas.map((n) => (
            <li
              key={n.id}
              className={cn(
                "rounded-md border px-3 py-2",
                n.delMostrador
                  ? "ml-6 border-celeste-borde bg-celeste text-navy-900"
                  : "mr-6 border-gold-200 bg-gold-100 text-gold-text",
              )}
            >
              {editando === n.id ? (
                <EditarNota
                  nota={n}
                  url={`${url}/${encodeURIComponent(n.id)}`}
                  onListo={(cambio) => {
                    setEditando(null);
                    if (cambio) onCambio();
                  }}
                />
              ) : (
                <>
                  <div className="flex items-start gap-2">
                    <p className="flex-1 text-body">{n.texto}</p>
                    {!!login && n.usuario === login && (
                      <button
                        type="button"
                        aria-label={`Editar nota: ${n.texto}`}
                        title="Editar nota"
                        className="rounded p-1 opacity-70 hover:opacity-100"
                        onClick={() => {
                          setEditando(n.id);
                          setEnviada(false);
                        }}
                      >
                        <Pencil className="size-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="mt-0.5 text-badge opacity-80">
                    {n.autor} · {formatFechaHora(n.fecha)}
                    {n.editada && " · (editada)"}
                  </p>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={enviar} noValidate className="flex flex-col gap-2">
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
                setEnviada(false);
              }}
            />
          )}
        </Field>
        <div className="flex items-center justify-end gap-3">
          {enviada && (
            <span role="status" className="flex items-center gap-1 text-small text-stock-ok-text">
              <Check className="size-4" /> Nota enviada
            </span>
          )}
          <Button type="submit" disabled={guardando}>
            {guardando ? <LoaderCircle className="animate-spin" /> : <Send />} Enviar
          </Button>
        </div>
      </form>
    </section>
  );
}

/** Corregir una nota propia, en su mismo lugar de la conversación. */
function EditarNota({
  nota,
  url,
  onListo,
}: {
  nota: NotaProceso;
  url: string;
  onListo: (cambio: boolean) => void;
}) {
  const [texto, setTexto] = useState(nota.texto);
  const { guardando, error, setError, guardar } = useGuardar();

  async function guardarCambio(e: FormEvent) {
    e.preventDefault();
    if (texto.trim().length < 2) return setError("Escribe la nota");
    if (texto.trim() === nota.texto) return onListo(false);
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
            maxLength={300}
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
