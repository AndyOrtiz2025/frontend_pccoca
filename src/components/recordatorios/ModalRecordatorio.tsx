"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Save } from "lucide-react";
import { Button, Field, Input, Modal, Select, Textarea, useToast } from "@/components/ui";
import { ErrorGeneral, useFormulario } from "@/hooks/useFormulario";
import { pedirApi, postApi } from "@/lib/http";
import {
  isoALocal,
  OPCIONES_INSISTIR,
  textoInsistir,
  textoRepeticion,
} from "@/lib/reglas/recordatorios";
import { recordatorioSchema } from "@/schemas/recordatorio.schema";
import type { RecordatorioVista, UnidadRepeticion } from "@/types/recordatorio";

/** Las opciones rápidas de "¿Se repite?" y la personalizada. */
const REPETIR = [
  { valor: "una_vez", texto: "Solo una vez", unidad: "una_vez", cada: 1 },
  { valor: "dia", texto: "Cada día", unidad: "dias", cada: 1 },
  { valor: "semana", texto: "Cada semana", unidad: "semanas", cada: 1 },
  { valor: "quince", texto: "Cada 15 días", unidad: "dias", cada: 15 },
  { valor: "mes", texto: "Cada mes", unidad: "meses", cada: 1 },
  { valor: "anio", texto: "Cada año", unidad: "anios", cada: 1 },
] as const;
type OpcionRepetir = (typeof REPETIR)[number]["valor"] | "otro";

function opcionDe(r: RecordatorioVista["repetir"]): OpcionRepetir {
  return REPETIR.find((o) => o.unidad === r.unidad && o.cada === r.cada)?.valor ?? "otro";
}

/** Fecha y hora de ahora en Guatemala, redondeada a la siguiente hora en punto. */
function siguienteHora(): { fecha: string; hora: string } {
  const local = isoALocal(new Date(Date.now() + 3_600_000).toISOString());
  return { fecha: local.slice(0, 10), hora: `${local.slice(11, 13)}:00` };
}

/** Nuevo o editar recordatorio. Paola puede ligarlo a un cliente frecuente. */
export function ModalRecordatorio({
  recordatorio,
  clientes,
  onClose,
}: {
  recordatorio: RecordatorioVista | null;
  /** Solo llegan para Paola. */
  clientes: { id: string; nombre: string }[];
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const { errores, limpiar, guardando, enviar } = useFormulario();
  // Al editar se parte de la próxima vez que toca; si es nuevo, de la siguiente hora en punto.
  const [inicio] = useState(() =>
    recordatorio
      ? {
          fecha: isoALocal(recordatorio.proxima).slice(0, 10),
          hora: isoALocal(recordatorio.proxima).slice(11, 16),
        }
      : siguienteHora(),
  );
  const [titulo, setTitulo] = useState(recordatorio?.titulo ?? "");
  const [nota, setNota] = useState(recordatorio?.nota ?? "");
  const [clienteId, setClienteId] = useState(recordatorio?.clienteId ?? "");
  const [fecha, setFecha] = useState(inicio.fecha);
  const [hora, setHora] = useState(inicio.hora);
  const [opcion, setOpcion] = useState<OpcionRepetir>(
    recordatorio ? opcionDe(recordatorio.repetir) : "una_vez",
  );
  const [cada, setCada] = useState(String(recordatorio?.repetir.cada ?? 2));
  const [unidad, setUnidad] = useState<Exclude<UnidadRepeticion, "una_vez">>(
    recordatorio && recordatorio.repetir.unidad !== "una_vez"
      ? recordatorio.repetir.unidad
      : "dias",
  );
  const [insistir, setInsistir] = useState(recordatorio?.insistirHoras ?? 24);

  const repetir =
    opcion === "otro"
      ? { unidad, cada: Number(cada) }
      : (({ unidad: u, cada: c }) => ({ unidad: u, cada: c }))(
          REPETIR.find((o) => o.valor === opcion)!,
        );

  async function guardar(e: FormEvent) {
    e.preventDefault();
    const ok = await enviar(
      recordatorioSchema,
      { titulo, nota, clienteId, fecha, hora, repetir, insistirHoras: insistir },
      (datos) =>
        recordatorio
          ? pedirApi("PATCH", `/api/recordatorios/${encodeURIComponent(recordatorio.id)}`, datos)
          : postApi("/api/recordatorios", datos),
    );
    if (!ok) return;
    toast(recordatorio ? "Recordatorio actualizado" : "Recordatorio creado", "success");
    router.refresh();
    onClose();
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={recordatorio ? "Editar recordatorio" : "Nuevo recordatorio"}
      subtitle="Te avisa en la campanita y en el Dashboard hasta que lo marques como hecho"
      footer={
        <>
          <ErrorGeneral mensaje={errores.general} className="mr-auto" />
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="form-recordatorio" disabled={guardando}>
            {guardando ? <LoaderCircle className="animate-spin" /> : <Save />} Guardar
          </Button>
        </>
      }
    >
      <form id="form-recordatorio" onSubmit={guardar} noValidate className="flex flex-col gap-4">
        <Field label="¿Qué te recuerdo?" error={errores.titulo}>
          {(id, desc) => (
            <Input
              id={id}
              autoFocus
              maxLength={100}
              placeholder="Ej. Declaración mensual de Juan Pérez"
              value={titulo}
              onChange={(e) => {
                setTitulo(e.target.value);
                limpiar("titulo");
              }}
              invalid={!!errores.titulo}
              aria-describedby={desc}
            />
          )}
        </Field>
        <Field label="Nota (opcional)" error={errores.nota}>
          {(id, desc) => (
            <Textarea
              id={id}
              rows={2}
              maxLength={500}
              placeholder="Lo que necesitas tener a mano"
              value={nota}
              onChange={(e) => {
                setNota(e.target.value);
                limpiar("nota");
              }}
              aria-describedby={desc}
            />
          )}
        </Field>
        {clientes.length > 0 && (
          <Field label="Cliente frecuente (opcional)" error={errores.clienteId}>
            {(id, desc) => (
              <Select
                id={id}
                value={clienteId}
                onChange={(e) => setClienteId(e.target.value)}
                aria-describedby={desc}
              >
                <option value="">Ninguno</option>
                {clientes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={recordatorio ? "Próxima vez" : "¿Cuándo?"} error={errores.fecha}>
            {(id, desc) => (
              <Input
                id={id}
                type="date"
                value={fecha}
                onChange={(e) => {
                  setFecha(e.target.value);
                  limpiar("fecha");
                }}
                invalid={!!errores.fecha}
                aria-describedby={desc}
              />
            )}
          </Field>
          <Field label="Hora" error={errores.hora}>
            {(id, desc) => (
              <Input
                id={id}
                type="time"
                value={hora}
                onChange={(e) => {
                  setHora(e.target.value);
                  limpiar("hora");
                }}
                invalid={!!errores.hora}
                aria-describedby={desc}
              />
            )}
          </Field>
        </div>
        <Field label="¿Se repite?" error={errores.repetir}>
          {(id, desc) => (
            <Select
              id={id}
              value={opcion}
              onChange={(e) => {
                setOpcion(e.target.value as OpcionRepetir);
                limpiar("repetir");
              }}
              aria-describedby={desc}
            >
              {REPETIR.map((o) => (
                <option key={o.valor} value={o.valor}>
                  {o.texto}
                </option>
              ))}
              <option value="otro">Personalizado…</option>
            </Select>
          )}
        </Field>
        {opcion === "otro" && (
          <div className="flex items-center gap-2">
            <span className="text-body text-ink">Cada</span>
            <Input
              aria-label="Cada cuántos"
              inputMode="numeric"
              className="w-20 tabular"
              value={cada}
              onChange={(e) => {
                setCada(e.target.value.replace(/\D/g, "").slice(0, 3));
                limpiar("repetir");
              }}
            />
            <Select
              aria-label="Unidad"
              className="w-36"
              value={unidad}
              onChange={(e) => setUnidad(e.target.value as typeof unidad)}
            >
              <option value="dias">días</option>
              <option value="semanas">semanas</option>
              <option value="meses">meses</option>
              <option value="anios">años</option>
            </Select>
            {Number(cada) > 0 && (
              <span className="text-small text-ink-muted">({textoRepeticion(repetir)})</span>
            )}
          </div>
        )}
        <Field
          label="Mientras no lo marques como hecho, ¿cada cuánto te aviso?"
          error={errores.insistirHoras}
        >
          {(id, desc) => (
            <Select
              id={id}
              value={insistir}
              onChange={(e) => setInsistir(Number(e.target.value))}
              aria-describedby={desc}
            >
              {OPCIONES_INSISTIR.map((h) => (
                <option key={h} value={h}>
                  {textoInsistir(h).replace("Te avisa c", "C")}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </form>
    </Modal>
  );
}
