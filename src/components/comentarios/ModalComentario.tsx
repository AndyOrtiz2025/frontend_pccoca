"use client";

import { useState, type FormEvent } from "react";
import { LoaderCircle, Send } from "lucide-react";
import { Button, Chip, Field, Modal, Tabs, Textarea, useToast } from "@/components/ui";
import { useErrorApi } from "@/hooks/useErrorApi";
import type { ComentarioEnviado } from "@/lib/api-comentarios";
import { cn } from "@/lib/cn";
import { formatFechaHora } from "@/lib/fechas";
import { ErrorApi, postApi } from "@/lib/http";
import { comentarioSchema, type ComentarioInput } from "@/schemas/comentario.schema";
import type { EstadoComentario } from "@/types/comentario";

const ESTADO: Record<EstadoComentario, { texto: string; tono: string }> = {
  enviado: { texto: "Enviado", tono: "bg-gray-100 text-ink-muted" },
  visto: { texto: "Visto", tono: "bg-stock-low-bg text-stock-low-text" },
  entendido: { texto: "Entendido", tono: "bg-stock-ok-bg text-stock-ok-text" },
};

const DESTINOS: { value: ComentarioInput["para"]; nombre: string; detalle: string }[] = [
  { value: "paola", nombre: "Paola", detalle: "Librería, Varios, Trámites" },
  { value: "oscar", nombre: "Oscar", detalle: "Tecnología, Servicios" },
];

interface ModalComentarioProps {
  open: boolean;
  onClose: () => void;
}

/** Pantalla 13: el Empleado envía un comentario o sugerencia a Paola u Oscar. */
export function ModalComentario({ open, onClose }: ModalComentarioProps) {
  const toast = useToast();
  const manejarError = useErrorApi();
  const [pestana, setPestana] = useState<"nuevo" | "enviados">("nuevo");
  const [para, setPara] = useState<ComentarioInput["para"] | null>(null);
  const [mensaje, setMensaje] = useState("");
  const [errores, setErrores] = useState<Partial<Record<"para" | "mensaje", string>>>({});
  const [enviando, setEnviando] = useState(false);
  const [enviados, setEnviados] = useState<ComentarioEnviado[] | null>(null);

  function cerrar() {
    setPestana("nuevo");
    setPara(null);
    setMensaje("");
    setErrores({});
    setEnviados(null);
    onClose();
  }

  async function verEnviados() {
    setPestana("enviados");
    try {
      const res = await fetch("/api/comentarios", { cache: "no-store" });
      const datos = (await res.json().catch(() => ({}))) as {
        enviados?: ComentarioEnviado[];
        error?: string;
      };
      if (!res.ok || !datos.enviados)
        throw new ErrorApi(datos.error ?? "No se pudieron cargar tus comentarios", res.status);
      setEnviados(datos.enviados);
    } catch (e) {
      setEnviados([]);
      manejarError(e instanceof ErrorApi ? e : new ErrorApi("Sin conexión con el servidor", 0));
    }
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const datos = comentarioSchema.safeParse({ para, mensaje });
    if (!datos.success) {
      const campos = datos.error.flatten().fieldErrors;
      setErrores({ para: campos.para?.[0], mensaje: campos.mensaje?.[0] });
      return;
    }
    setEnviando(true);
    try {
      await postApi("/api/comentarios", datos.data);
      const nombre = DESTINOS.find((d) => d.value === datos.data.para)?.nombre;
      toast(`Comentario enviado a ${nombre}`, "success");
      cerrar();
    } catch (err) {
      manejarError(err);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={cerrar}
      title="Enviar comentario"
      subtitle="Avisa si falta un producto o sugiere una compra"
      size="sm"
      footer={
        pestana === "nuevo" ? (
          <>
            <Button variant="secondary" onClick={cerrar}>
              Cancelar
            </Button>
            <Button type="submit" form="form-comentario" disabled={enviando}>
              {enviando ? <LoaderCircle className="animate-spin" /> : <Send />}
              Enviar
            </Button>
          </>
        ) : (
          <Button variant="secondary" onClick={cerrar}>
            Cerrar
          </Button>
        )
      }
    >
      <Tabs
        ariaLabel="Comentarios"
        className="-mt-1 mb-4"
        value={pestana}
        onChange={(v) => (v === "enviados" ? verEnviados() : setPestana("nuevo"))}
        items={[
          { value: "nuevo", label: "Nuevo" },
          { value: "enviados", label: "Enviados" },
        ]}
      />
      {pestana === "enviados" ? (
        enviados === null ? (
          <p className="flex items-center gap-2 py-6 text-body text-ink-muted">
            <LoaderCircle className="size-4 animate-spin" /> Cargando…
          </p>
        ) : enviados.length === 0 ? (
          <p className="py-6 text-center text-body text-ink-muted">
            Todavía no has enviado comentarios.
          </p>
        ) : (
          <ul
            aria-label="Mis comentarios enviados"
            className="flex max-h-80 flex-col gap-2 overflow-y-auto"
          >
            {enviados.map((c) => (
              <li key={c.id} className="rounded-md border border-gray-200 px-3 py-2.5">
                <p className="flex items-center justify-between gap-2 text-small text-ink-muted">
                  <span>
                    Para {c.para === "paola" ? "Paola" : "Oscar"} · {formatFechaHora(c.fecha)}
                  </span>
                  <Chip tono={ESTADO[c.estado].tono}>{ESTADO[c.estado].texto}</Chip>
                </p>
                <p className="mt-1 text-body whitespace-pre-line text-ink">{c.mensaje}</p>
              </li>
            ))}
          </ul>
        )
      ) : (
        <form id="form-comentario" onSubmit={enviar} noValidate className="flex flex-col gap-4">
          <fieldset>
            <legend className="mb-1.5 text-small font-medium text-ink">¿Para quién?</legend>
            <div role="radiogroup" className="grid grid-cols-2 gap-2">
              {DESTINOS.map((d) => {
                const elegido = para === d.value;
                return (
                  <button
                    key={d.value}
                    type="button"
                    role="radio"
                    aria-checked={elegido}
                    onClick={() => setPara(d.value)}
                    className={cn(
                      "flex items-center gap-2.5 rounded-md border p-2.5 text-left transition-colors",
                      elegido
                        ? "border-gold-500 bg-gold-50 shadow-[0_0_0_1px_var(--color-gold-500)]"
                        : "border-gray-300 hover:border-navy-300",
                    )}
                  >
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-navy-900 text-small font-semibold text-white">
                      {d.nombre[0]}
                    </span>
                    <span>
                      <span className="block text-body font-semibold text-ink-strong">
                        {d.nombre}
                      </span>
                      <span className="block text-badge text-ink-muted">{d.detalle}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            {errores.para && <p className="mt-1.5 text-small text-stock-out">{errores.para}</p>}
          </fieldset>

          <Field label="Comentario" error={errores.mensaje}>
            {(id, desc) => (
              <Textarea
                id={id}
                rows={4}
                maxLength={500}
                value={mensaje}
                onChange={(e) => setMensaje(e.target.value)}
                invalid={!!errores.mensaje}
                aria-describedby={desc}
                placeholder="Ej. Se acabaron los folders tamaño oficio, ¿pedimos más?"
              />
            )}
          </Field>
        </form>
      )}
    </Modal>
  );
}
