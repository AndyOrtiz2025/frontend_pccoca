"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Pencil, Plus, Save, StickyNote, Trash2 } from "lucide-react";
import {
  Button,
  Card,
  Confirmar,
  Field,
  Input,
  Modal,
  SearchInput,
  Textarea,
  useToast,
} from "@/components/ui";
import { useErrorApi } from "@/hooks/useErrorApi";
import { formatFechaHora } from "@/lib/fechas";
import { ErrorApi, pedirApi } from "@/lib/http";
import { normalizar } from "@/lib/reglas/busqueda";
import { notaPersonalSchema } from "@/schemas/comentario.schema";
import type { NotaPersonal } from "@/types/comentario";

/** Pantalla 25: notas libres en tarjetas con buscador (Paola y Oscar, cada quien las suyas). */
export function BlockNotas({ notas }: { notas: NotaPersonal[] }) {
  const router = useRouter();
  const toast = useToast();
  const manejarError = useErrorApi();
  const [consulta, setConsulta] = useState("");
  const [editando, setEditando] = useState<NotaPersonal | "nueva" | null>(null);
  const [borrando, setBorrando] = useState<NotaPersonal | null>(null);

  const q = normalizar(consulta);
  const visibles = notas.filter((n) => !q || normalizar(`${n.titulo} ${n.contenido}`).includes(q));

  async function borrar() {
    if (!borrando) return;
    try {
      await pedirApi("DELETE", `/api/notas/${encodeURIComponent(borrando.id)}`);
      toast("Nota borrada", "success");
      setBorrando(null);
      router.refresh();
    } catch (e) {
      manejarError(e);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SearchInput
          aria-label="Buscar nota"
          placeholder="Buscar en tus notas"
          value={consulta}
          onChange={(e) => setConsulta(e.target.value)}
          className="w-80"
        />
        <Button onClick={() => setEditando("nueva")}>
          <Plus /> Nueva nota
        </Button>
      </div>

      {visibles.length === 0 ? (
        <Card className="flex flex-col items-center gap-2 px-5 py-12 text-center text-body text-ink-muted">
          <StickyNote className="size-6" />
          {q ? "Ninguna nota coincide con la búsqueda." : "Todavía no tienes notas."}
        </Card>
      ) : (
        <ul aria-label="Mis notas" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visibles.map((n) => (
            <li key={n.id}>
              <Card className="flex h-full flex-col gap-2 p-4">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="min-w-0 font-semibold break-words text-ink-strong">{n.titulo}</h3>
                  <div className="flex shrink-0 gap-1.5">
                    <Button
                      variant="icon"
                      size="sm"
                      aria-label={`Editar ${n.titulo}`}
                      onClick={() => setEditando(n)}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      variant="icon"
                      size="sm"
                      aria-label={`Borrar ${n.titulo}`}
                      onClick={() => setBorrando(n)}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </div>
                <p className="line-clamp-6 flex-1 text-body break-words whitespace-pre-line text-ink">
                  {n.contenido}
                </p>
                <p className="text-small text-ink-muted">
                  {n.editada === n.creada ? "Creada" : "Editada"} el {formatFechaHora(n.editada)}
                </p>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {editando && (
        <ModalNota
          nota={editando === "nueva" ? null : editando}
          onClose={() => setEditando(null)}
        />
      )}
      {borrando && (
        <Confirmar
          titulo="¿Borrar nota?"
          textoConfirmar="Borrar"
          peligro
          onConfirmar={borrar}
          onCancelar={() => setBorrando(null)}
        >
          Se borrará <strong>{borrando.titulo}</strong>. No se puede recuperar.
        </Confirmar>
      )}
    </div>
  );
}

function ModalNota({ nota, onClose }: { nota: NotaPersonal | null; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const manejarError = useErrorApi();
  const [titulo, setTitulo] = useState(nota?.titulo ?? "");
  const [contenido, setContenido] = useState(nota?.contenido ?? "");
  const [errores, setErrores] = useState<Partial<Record<"titulo" | "contenido", string>>>({});
  const [guardando, setGuardando] = useState(false);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    const r = notaPersonalSchema.safeParse({ titulo, contenido });
    if (!r.success) {
      const campos = r.error.flatten().fieldErrors;
      return setErrores({ titulo: campos.titulo?.[0], contenido: campos.contenido?.[0] });
    }
    setGuardando(true);
    try {
      if (nota) await pedirApi("PATCH", `/api/notas/${encodeURIComponent(nota.id)}`, r.data);
      else await pedirApi("POST", "/api/notas", r.data);
      toast(nota ? "Nota actualizada" : "Nota guardada", "success");
      onClose();
      router.refresh();
    } catch (err) {
      if (err instanceof ErrorApi && (err.status === 400 || err.status === 409))
        setErrores({ contenido: err.message });
      else manejarError(err);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={nota ? "Editar nota" : "Nueva nota"}
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="form-nota" disabled={guardando}>
            {guardando ? <LoaderCircle className="animate-spin" /> : <Save />}
            Guardar
          </Button>
        </>
      }
    >
      <form id="form-nota" onSubmit={guardar} noValidate className="flex flex-col gap-4">
        <Field label="Título" error={errores.titulo} hint="Sirve para encontrarla con el buscador">
          {(id, d) => (
            <Input
              id={id}
              aria-describedby={d}
              autoFocus
              maxLength={80}
              placeholder="Ej. Pedidos de diciembre"
              value={titulo}
              onChange={(e) => {
                setTitulo(e.target.value);
                setErrores((x) => ({ ...x, titulo: undefined }));
              }}
            />
          )}
        </Field>
        <Field label="Contenido" error={errores.contenido}>
          {(id, d) => (
            <Textarea
              id={id}
              aria-describedby={d}
              rows={8}
              maxLength={2000}
              value={contenido}
              onChange={(e) => {
                setContenido(e.target.value);
                setErrores((x) => ({ ...x, contenido: undefined }));
              }}
            />
          )}
        </Field>
      </form>
    </Modal>
  );
}
