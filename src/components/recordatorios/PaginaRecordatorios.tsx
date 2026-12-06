"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlarmClock,
  BellRing,
  CircleCheck,
  CircleOff,
  Clock,
  Contact,
  Pencil,
  Plus,
  Repeat,
  Trash2,
} from "lucide-react";
import {
  Button,
  Card,
  Chip,
  Confirmar,
  Field,
  Input,
  Modal,
  Tabs,
  useToast,
} from "@/components/ui";
import { useErrorApi } from "@/hooks/useErrorApi";
import { cn } from "@/lib/cn";
import { formatFechaHora } from "@/lib/fechas";
import { ErrorApi, pedirApi, postApi } from "@/lib/http";
import { isoALocal, textoInsistir, textoRepeticion } from "@/lib/reglas/recordatorios";
import type { RecordatorioVista } from "@/types/recordatorio";
import { ModalRecordatorio } from "./ModalRecordatorio";

type Pestana = "activos" | "terminados";

/**
 * Recordatorios de Paola u Oscar: trámites mensuales, pagos, lo que dejó para mañana…
 * Avisan hasta que se marcan como hechos; "Recordarme después" los pospone.
 */
export function PaginaRecordatorios({
  rol,
  activos,
  terminados,
  clientes,
}: {
  rol: "paola" | "oscar";
  activos: RecordatorioVista[];
  terminados: RecordatorioVista[];
  clientes: { id: string; nombre: string }[];
}) {
  const router = useRouter();
  const toast = useToast();
  const manejarError = useErrorApi();
  const [pestana, setPestana] = useState<Pestana>("activos");
  const [editando, setEditando] = useState<RecordatorioVista | "nuevo" | null>(null);
  const [posponer, setPosponer] = useState<RecordatorioVista | null>(null);
  const [terminar, setTerminar] = useState<RecordatorioVista | null>(null);
  const [eliminar, setEliminar] = useState<RecordatorioVista | null>(null);
  const [vaciar, setVaciar] = useState(false);
  const tocan = activos.filter((r) => r.toca);
  const proximos = activos.filter((r) => !r.toca);

  async function accion(r: RecordatorioVista, que: "hecho" | "terminar", aviso: string) {
    try {
      await postApi(`/api/recordatorios/${encodeURIComponent(r.id)}/${que}`);
      toast(aviso, "success");
      router.refresh();
    } catch (e) {
      manejarError(e);
    }
  }

  function hecho(r: RecordatorioVista) {
    const aviso =
      r.repetir.unidad === "una_vez"
        ? `Listo: "${r.titulo}" quedó como hecho`
        : `Listo: te lo recuerdo otra vez ${textoRepeticion(r.repetir).toLowerCase()}`;
    return accion(r, "hecho", aviso);
  }

  async function borrar() {
    if (!eliminar) return;
    try {
      await pedirApi("DELETE", `/api/recordatorios/${encodeURIComponent(eliminar.id)}`);
      toast("Recordatorio eliminado", "success");
      setEliminar(null);
      router.refresh();
    } catch (e) {
      manejarError(e);
    }
  }

  async function vaciarTerminados() {
    try {
      const { quitados } = await postApi<{ quitados: number }>("/api/recordatorios/vaciar");
      toast(
        quitados === 1
          ? "Se quitó 1 recordatorio terminado"
          : `Se quitaron ${quitados} recordatorios terminados`,
        "success",
      );
      setVaciar(false);
      router.refresh();
    } catch (e) {
      manejarError(e);
    }
  }

  const tarjeta = (r: RecordatorioVista) => (
    <TarjetaRecordatorio
      key={r.id}
      r={r}
      rol={rol}
      onHecho={() => hecho(r)}
      onPosponer={() => setPosponer(r)}
      onEditar={() => setEditando(r)}
      onTerminar={() => setTerminar(r)}
      onEliminar={() => setEliminar(r)}
    />
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-body text-ink-muted">
          Lo que tienes que hacer cada mes, cada año o mañana. Te avisa hasta que lo marques como
          hecho.
        </p>
        <Button onClick={() => setEditando("nuevo")}>
          <Plus /> Nuevo recordatorio
        </Button>
      </div>

      <Tabs
        ariaLabel="Recordatorios"
        value={pestana}
        onChange={setPestana}
        items={[
          { value: "activos", label: "Activos", count: activos.length },
          { value: "terminados", label: "Terminados", count: terminados.length },
        ]}
      />

      {pestana === "activos" ? (
        activos.length === 0 ? (
          <Vacio texto="No tienes recordatorios. Crea uno con “Nuevo recordatorio”." />
        ) : (
          <>
            {tocan.length > 0 && (
              <section aria-label="Ya toca" className="flex flex-col gap-3">
                <Encabezado
                  icono={<BellRing />}
                  clase="bg-grad-gold text-navy-900"
                  texto="Ya toca"
                  cuantos={tocan.length}
                />
                {tocan.map(tarjeta)}
              </section>
            )}
            {proximos.length > 0 && (
              <section aria-label="Próximos" className="flex flex-col gap-3">
                <Encabezado
                  icono={<Clock />}
                  clase="bg-navy-900 text-white"
                  texto="Próximos"
                  cuantos={proximos.length}
                />
                {proximos.map(tarjeta)}
              </section>
            )}
          </>
        )
      ) : terminados.length === 0 ? (
        <Vacio texto="Aquí salen los recordatorios terminados del último mes." />
      ) : (
        <section aria-label="Terminados" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-small text-ink-muted">
              Se guardan un mes y después se borran solos.
            </p>
            <Button variant="outline" size="sm" onClick={() => setVaciar(true)}>
              <Trash2 /> Vaciar terminados
            </Button>
          </div>
          {terminados.map(tarjeta)}
        </section>
      )}

      {editando && (
        <ModalRecordatorio
          recordatorio={editando === "nuevo" ? null : editando}
          clientes={clientes}
          onClose={() => setEditando(null)}
        />
      )}
      {posponer && <ModalPosponer r={posponer} onClose={() => setPosponer(null)} />}
      {terminar && (
        <Confirmar
          titulo={`¿Terminar "${terminar.titulo}"?`}
          textoConfirmar="Sí, terminar"
          peligro
          onConfirmar={async () => {
            await accion(terminar, "terminar", "Recordatorio terminado: ya no te avisa");
            setTerminar(null);
          }}
          onCancelar={() => setTerminar(null)}
        >
          Ya no se repite ni te avisa más. Queda en Terminados por un mes.
        </Confirmar>
      )}
      {vaciar && (
        <Confirmar
          titulo="¿Vaciar los terminados?"
          textoConfirmar="Sí, vaciar"
          peligro
          onConfirmar={vaciarTerminados}
          onCancelar={() => setVaciar(false)}
        >
          Se quitarán los {terminados.length} recordatorios terminados. Los activos no se tocan.
        </Confirmar>
      )}
      {eliminar && (
        <Confirmar
          titulo="¿Eliminar el recordatorio?"
          textoConfirmar="Sí, eliminar"
          peligro
          onConfirmar={borrar}
          onCancelar={() => setEliminar(null)}
        >
          Se eliminará <strong>{eliminar.titulo}</strong>.
        </Confirmar>
      )}
    </div>
  );
}

function Encabezado({
  icono,
  clase,
  texto,
  cuantos,
}: {
  icono: ReactNode;
  clase: string;
  texto: string;
  cuantos: number;
}) {
  return (
    <h3 className="flex items-center gap-2 text-body font-semibold text-ink-strong">
      <span
        className={cn("flex size-7 items-center justify-center rounded-full [&_svg]:size-4", clase)}
      >
        {icono}
      </span>
      {texto}
      <span className="rounded-full bg-gray-200 px-2 py-0.5 text-small tabular">{cuantos}</span>
    </h3>
  );
}

function Vacio({ texto }: { texto: string }) {
  return (
    <Card className="flex flex-col items-center gap-2 px-5 py-10 text-center text-body text-ink-muted">
      <AlarmClock className="size-6" />
      {texto}
    </Card>
  );
}

type Estado = "toca" | "pospuesto" | "proximo" | "hecho" | "terminado";

/** Colores por estado: dorado ya toca, morado pospuesto, azul próximo, verde hecho, gris terminado. */
const ESTILO: Record<
  Estado,
  { borde: string; fondo: string; hoja: string; texto: string; etiqueta: string }
> = {
  toca: {
    borde: "border-l-gold-500",
    fondo: "bg-gold-50",
    hoja: "bg-grad-gold text-navy-900",
    texto: "font-semibold text-gold-text",
    etiqueta: "Ya toca",
  },
  pospuesto: {
    borde: "border-l-st-listo",
    fondo: "bg-st-listo-bg/40",
    hoja: "bg-st-listo text-white",
    texto: "font-medium text-st-listo-text",
    etiqueta: "Pospuesto",
  },
  proximo: {
    borde: "border-l-navy-700",
    fondo: "bg-white",
    hoja: "bg-navy-900 text-white",
    texto: "text-ink-muted",
    etiqueta: "Próximo",
  },
  hecho: {
    borde: "border-l-stock-ok",
    fondo: "bg-white",
    hoja: "bg-st-entregado text-white",
    texto: "font-medium text-stock-ok-text",
    etiqueta: "Hecho",
  },
  terminado: {
    borde: "border-l-gray-300",
    fondo: "bg-white",
    hoja: "bg-gray-200 text-ink",
    texto: "text-ink-muted",
    etiqueta: "Terminado",
  },
};

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

function estadoDe(r: RecordatorioVista): Estado {
  if (r.terminado) return r.terminado.motivo;
  if (r.toca) return "toca";
  if (r.llego) return "pospuesto";
  return "proximo";
}

/** Hojita de calendario con el día y el mes de la fecha que importa. */
function HojaCalendario({ iso, clase }: { iso: string; clase: string }) {
  const local = isoALocal(iso);
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-14 shrink-0 flex-col items-center justify-center rounded-md leading-none shadow-sm",
        clase,
      )}
    >
      <span className="text-[22px] font-bold tabular">{Number(local.slice(8, 10))}</span>
      <span className="mt-1 text-overline font-semibold tracking-wider uppercase">
        {MESES[Number(local.slice(5, 7)) - 1]}
      </span>
    </span>
  );
}

function TarjetaRecordatorio({
  r,
  rol,
  onHecho,
  onPosponer,
  onEditar,
  onTerminar,
  onEliminar,
}: {
  r: RecordatorioVista;
  rol: "paola" | "oscar";
  onHecho: () => void;
  onPosponer: () => void;
  onEditar: () => void;
  onTerminar: () => void;
  onEliminar: () => void;
}) {
  const estado = estadoDe(r);
  const e = ESTILO[estado];
  let cuando: string;
  let fechaHoja = r.proxima;
  if (r.terminado) {
    cuando = `${e.etiqueta} el ${formatFechaHora(r.terminado.fecha)}`;
    fechaHoja = r.terminado.fecha;
  } else if (estado === "toca") cuando = `Toca desde el ${formatFechaHora(r.proxima)}`;
  else if (estado === "pospuesto") {
    cuando = `Pospuesto: te aviso el ${formatFechaHora(r.pospuestoHasta!)}`;
    fechaHoja = r.pospuestoHasta!;
  } else cuando = `Próxima vez: ${formatFechaHora(r.proxima)}`;

  return (
    <Card
      role="article"
      aria-label={r.titulo}
      className={cn("border-l-4 px-5 py-4", e.borde, e.fondo)}
    >
      <div className="flex flex-wrap items-start gap-4">
        <HojaCalendario iso={fechaHoja} clase={e.hoja} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-ink-strong">{r.titulo}</p>
          {r.nota && <p className="mt-0.5 text-body whitespace-pre-line text-ink">{r.nota}</p>}
          <p className={cn("mt-1 text-small", e.texto)}>{cuando}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Chip tono="bg-st-recibido-bg text-navy-900">
              <Repeat className="size-3" /> {textoRepeticion(r.repetir)}
            </Chip>
            {!r.terminado && (
              <Chip tono="bg-stock-low-bg text-stock-low-text">
                <BellRing className="size-3" /> {textoInsistir(r.insistirHoras)}
              </Chip>
            )}
            {r.clienteNombre && rol === "paola" && (
              <Link href={`/paola/clientes/${encodeURIComponent(r.clienteId!)}`}>
                <Chip tono="bg-navy-900 text-white hover:bg-navy-800">
                  <Contact className="size-3" /> {r.clienteNombre}
                </Chip>
              </Link>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {r.terminado ? (
            <Button size="sm" variant="danger" onClick={onEliminar}>
              <Trash2 /> Eliminar
            </Button>
          ) : (
            <>
              {/* Se respetan los tiempos: "Hecho" solo cuando ya llegó la fecha. */}
              {r.llego && (
                <Button size="sm" variant={r.toca ? "primary" : "outline"} onClick={onHecho}>
                  <CircleCheck /> Hecho
                </Button>
              )}
              {r.toca && (
                <Button size="sm" variant="outline" onClick={onPosponer}>
                  <AlarmClock /> Recordarme después
                </Button>
              )}
              <Button
                size="sm"
                variant="icon"
                aria-label={`Editar ${r.titulo}`}
                title="Editar"
                onClick={onEditar}
              >
                <Pencil />
              </Button>
              <Button
                size="sm"
                variant="outline"
                aria-label={`Terminar ${r.titulo}`}
                title="Ya no se repite ni avisa"
                onClick={onTerminar}
              >
                <CircleOff /> Terminar
              </Button>
            </>
          )}
        </div>
      </div>
    </Card>
  );
}

/** "Recordarme después": rápido (1 hora, 3 horas, mañana) o en otra fecha y hora. */
function ModalPosponer({ r, onClose }: { r: RecordatorioVista; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const manejarError = useErrorApi();
  const [fecha, setFecha] = useState(() =>
    isoALocal(new Date(Date.now() + 86_400_000).toISOString()).slice(0, 10),
  );
  const [hora, setHora] = useState("08:00");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function posponer(cuerpo: { opcion: string } | { fecha: string; hora: string }) {
    setEnviando(true);
    setError(null);
    try {
      const { recordatorio } = await postApi<{ recordatorio: RecordatorioVista }>(
        `/api/recordatorios/${encodeURIComponent(r.id)}/posponer`,
        cuerpo,
      );
      toast(`Te lo recuerdo el ${formatFechaHora(recordatorio.pospuestoHasta!)}`, "success");
      router.refresh();
      onClose();
    } catch (e) {
      if (e instanceof ErrorApi && [400, 409].includes(e.status)) setError(e.message);
      else manejarError(e);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal open onClose={onClose} title="Recordarme después" subtitle={r.titulo} size="sm">
      <div className="flex flex-col gap-4">
        <div className="grid gap-2 sm:grid-cols-3">
          <Button variant="outline" disabled={enviando} onClick={() => posponer({ opcion: "1h" })}>
            En 1 hora
          </Button>
          <Button variant="outline" disabled={enviando} onClick={() => posponer({ opcion: "3h" })}>
            En 3 horas
          </Button>
          <Button
            variant="outline"
            disabled={enviando}
            onClick={() => posponer({ opcion: "manana" })}
          >
            Mañana 8:00 a. m.
          </Button>
        </div>
        <div className="border-t border-gray-200 pt-4">
          <p className="mb-2 text-small font-semibold text-ink-strong">Otra fecha y hora</p>
          <div className="grid grid-cols-[1fr_auto] items-end gap-2">
            <div className="grid grid-cols-2 gap-2">
              <Field label="Fecha">
                {(id) => (
                  <Input
                    id={id}
                    type="date"
                    value={fecha}
                    onChange={(e) => setFecha(e.target.value)}
                  />
                )}
              </Field>
              <Field label="Hora">
                {(id) => (
                  <Input
                    id={id}
                    type="time"
                    value={hora}
                    onChange={(e) => setHora(e.target.value)}
                  />
                )}
              </Field>
            </div>
            <Button variant="dark" disabled={enviando} onClick={() => posponer({ fecha, hora })}>
              Posponer
            </Button>
          </div>
          {error && (
            <p role="alert" className="mt-2 text-small text-stock-out">
              {error}
            </p>
          )}
        </div>
      </div>
    </Modal>
  );
}
