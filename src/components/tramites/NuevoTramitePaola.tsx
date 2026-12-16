"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Plus, Save } from "lucide-react";
import {
  Button,
  Checkbox,
  Field,
  Input,
  Modal,
  SegmentedControl,
  TelefonoInput,
  useToast,
} from "@/components/ui";
import { useErrorApi } from "@/hooks/useErrorApi";
import { formatQ } from "@/lib/format";
import { ErrorApi, pedirApi } from "@/lib/http";
import { delCatalogo, type OpcionTramite } from "@/lib/reglas/caja";
import { centavos } from "@/lib/reglas/dinero";
import { tramitePaolaSchema } from "@/schemas/caja.schema";

type Modo = "entregado" | "mostrador";
type Medio = "caja" | "transferencia";

const MEDIOS: { value: Medio; label: string }[] = [
  { value: "caja", label: "En el local" },
  { value: "transferencia", label: "Transferencia" },
];

const soloDinero = (v: string) => v.replace(/[^0-9.]/g, "");

/** Lista de sugerencias del catálogo para el campo "¿Qué trámite fue?". */
export function ListaCatalogo({
  id,
  opciones,
}: Readonly<{ id: string; opciones: OpcionTramite[] }>) {
  return (
    <datalist id={id}>
      {opciones.map((o) => (
        <option key={o.id} value={o.nombre} />
      ))}
    </datalist>
  );
}

/**
 * Botón y ventana para que Paola registre un trámite que hizo por su cuenta (desde su casa o con
 * un cliente que la llamó): ya entregado y pagado, o Listo para que el mostrador lo entregue.
 */
export function NuevoTramitePaola({ opciones }: Readonly<{ opciones: OpcionTramite[] }>) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <Button onClick={() => setAbierto(true)}>
        <Plus /> Nuevo trámite
      </Button>
      {abierto && <ModalTramitePaola opciones={opciones} onClose={() => setAbierto(false)} />}
    </>
  );
}

function ModalTramitePaola({
  opciones,
  onClose,
}: Readonly<{ opciones: OpcionTramite[]; onClose: () => void }>) {
  const router = useRouter();
  const toast = useToast();
  const manejarError = useErrorApi();
  const [tramite, setTramite] = useState("");
  const [monto, setMonto] = useState("");
  const [cliente, setCliente] = useState("");
  const [telefono, setTelefono] = useState("");
  const [modo, setModo] = useState<Modo>("mostrador");
  const [medio, setMedio] = useState<Medio>("caja");
  const [anticipo, setAnticipo] = useState("");
  const [medioAnticipo, setMedioAnticipo] = useState<Medio>("transferencia");
  const [despues, setDespues] = useState(false);
  const [error, setError] = useState<string>();
  const [guardando, setGuardando] = useState(false);

  const pagado = Number(anticipo) || 0;
  const falta = centavos((Number(monto) || 0) - pagado);

  function elegirTramite(texto: string) {
    setTramite(texto);
    setError(undefined);
    const o = delCatalogo(opciones, texto);
    if (o?.precio !== undefined && monto === "") setMonto(String(o.precio));
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    const o = delCatalogo(opciones, tramite);
    const r = tramitePaolaSchema.safeParse({
      cliente: { nombre: cliente, telefono },
      ...(o ? { tramiteId: o.id } : { nombre: tramite }),
      monto,
      modo,
      ...(modo === "entregado" ? { medio } : pagado > 0 && { anticipo, medioAnticipo }),
    });
    if (!r.success) return setError(r.error.issues[0]?.message);
    setGuardando(true);
    try {
      await pedirApi("POST", "/api/tramites-de-paola", r.data);
      toast(
        modo === "entregado"
          ? "Trámite anotado: ya cuenta en la caja"
          : "Listo para que el mostrador lo entregue",
        "success",
      );
      onClose();
      router.refresh();
    } catch (err) {
      if (
        err instanceof ErrorApi &&
        (err.status === 400 || err.status === 409 || err.status === 404)
      )
        setError(err.message);
      else manejarError(err);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Nuevo trámite"
      subtitle="Uno que hiciste por tu cuenta, sin pasar por el mostrador"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="form-tramite-paola" disabled={guardando}>
            {guardando ? <LoaderCircle className="animate-spin" /> : <Save />}
            Guardar
          </Button>
        </>
      }
    >
      <form id="form-tramite-paola" onSubmit={guardar} noValidate className="flex flex-col gap-4">
        {error && (
          <p role="alert" className="bg-red-50 rounded-sm px-3 py-2 text-small text-stock-out">
            {error}
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
          <Field label="¿Qué trámite fue?" hint="Elige uno del catálogo o escribe otro">
            {(id, desc) => (
              <>
                <Input
                  id={id}
                  aria-describedby={desc}
                  list="catalogo-tramite-paola"
                  maxLength={140}
                  autoFocus
                  value={tramite}
                  onChange={(e) => elegirTramite(e.target.value)}
                />
                <ListaCatalogo id="catalogo-tramite-paola" opciones={opciones} />
              </>
            )}
          </Field>
          <Field label="Total (Q)">
            {(id, desc) => (
              <Input
                id={id}
                aria-describedby={desc}
                inputMode="decimal"
                placeholder="0.00"
                value={monto}
                onChange={(e) => setMonto(soloDinero(e.target.value))}
              />
            )}
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-[1fr_160px]">
          <Field label="Cliente (opcional)">
            {(id, desc) => (
              <Input
                id={id}
                aria-describedby={desc}
                maxLength={100}
                value={cliente}
                onChange={(e) => setCliente(e.target.value)}
              />
            )}
          </Field>
          <Field label="Teléfono (opcional)">
            {(id, desc) => (
              <TelefonoInput
                id={id}
                aria-describedby={desc}
                value={telefono}
                onChange={(v) => {
                  setTelefono(v);
                  setError(undefined);
                }}
              />
            )}
          </Field>
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-small font-medium text-ink">¿Cómo termina?</span>
          <SegmentedControl
            ariaLabel="¿Cómo termina?"
            value={modo}
            onChange={setModo}
            options={[
              { value: "mostrador", label: "Lo entrega el mostrador" },
              { value: "entregado", label: "Ya lo entregué y pagó" },
            ]}
          />
        </div>
        {modo === "entregado" ? (
          <div className="flex flex-col gap-2">
            <span className="text-small font-medium text-ink">¿Cómo pagó?</span>
            <SegmentedControl
              ariaLabel="¿Cómo pagó?"
              value={medio}
              onChange={setMedio}
              options={MEDIOS}
            />
            <p className="text-small text-ink-muted">
              {medio === "caja"
                ? "El dinero está en la caja: cuenta en el cuadre de hoy."
                : "Cuenta como ingreso, pero el cuadre sabe que no está en la caja."}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <Field label="¿Ya pagó algo? (Q, opcional)">
              {(id, desc) => (
                <Input
                  id={id}
                  aria-describedby={desc}
                  inputMode="decimal"
                  placeholder="0.00"
                  value={anticipo}
                  onChange={(e) => setAnticipo(soloDinero(e.target.value))}
                />
              )}
            </Field>
            {pagado > 0 && (
              <div className="flex flex-col gap-2">
                <span className="text-small font-medium text-ink">¿Cómo lo pagó?</span>
                <SegmentedControl
                  ariaLabel="¿Cómo pagó lo que ya dejó?"
                  value={medioAnticipo}
                  onChange={setMedioAnticipo}
                  options={MEDIOS}
                />
              </div>
            )}
            <Checkbox
              label="El cliente pagará después (el mostrador lo carga a Pendientes al entregar)"
              checked={despues}
              onChange={setDespues}
            />
            <p className="text-small text-ink-muted">
              Queda Listo para entregar y al mostrador le sale cobrar{" "}
              <strong className="text-ink">{formatQ(Math.max(falta, 0))}</strong>. Después de
              guardar puedes agregarle los archivos para entregar.
            </p>
          </div>
        )}
      </form>
    </Modal>
  );
}
