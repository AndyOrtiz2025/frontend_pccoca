"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { HandCoins, LoaderCircle, Save, Trash2 } from "lucide-react";
import { Button, Checkbox, Confirmar, Field, Input, Modal, useToast } from "@/components/ui";
import { useErrorApi } from "@/hooks/useErrorApi";
import { diaDeGuatemala, formatFecha } from "@/lib/fechas";
import { formatQ } from "@/lib/format";
import { ErrorApi, pedirApi } from "@/lib/http";
import { adelantoSchema } from "@/schemas/caja.schema";
import type { AdelantoGasto, GastoReporte } from "@/types/reporte";

/**
 * Adelantos de un gasto del mes: cuánto se ha dado y cuánto falta (ej. el local se paga en
 * partes). Si el dinero salió de la caja, el cuadre de ese día lo descuenta.
 */
export function AdelantosGasto({ gasto, mes }: Readonly<{ gasto: GastoReporte; mes: string }>) {
  const router = useRouter();
  const toast = useToast();
  const manejarError = useErrorApi();
  const [abierto, setAbierto] = useState(false);
  const [quitando, setQuitando] = useState<AdelantoGasto>();

  async function quitar(a: AdelantoGasto) {
    try {
      await pedirApi(
        "DELETE",
        `/api/gastos/${encodeURIComponent(gasto.id)}/adelantos/${encodeURIComponent(a.id)}?mes=${encodeURIComponent(mes)}`,
      );
      toast("Adelanto quitado", "success");
      setQuitando(undefined);
      router.refresh();
    } catch (e) {
      manejarError(e);
    }
  }

  if (gasto.monto === 0 && gasto.adelantos.length === 0) return null;
  return (
    <div className="flex flex-col gap-1 pl-1 text-small text-ink-muted">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {gasto.adelantado > 0 ? (
          <span>
            Adelantado {formatQ(gasto.adelantado)} ·{" "}
            {gasto.pendiente > 0 ? (
              <span className="text-stock-low-text">quedan {formatQ(gasto.pendiente)}</span>
            ) : (
              <span className="text-stock-ok-text">pagado completo</span>
            )}
          </span>
        ) : (
          <span>Sin adelantos</span>
        )}
        {gasto.pendiente > 0 && (
          <button
            type="button"
            className="font-medium text-ink underline-offset-2 hover:underline"
            aria-label={`Adelanto a ${gasto.nombre}`}
            onClick={() => setAbierto(true)}
          >
            + Adelanto
          </button>
        )}
      </div>
      {gasto.adelantos.length > 0 && (
        <ul aria-label={`Adelantos de ${gasto.nombre}`} className="flex flex-col">
          {gasto.adelantos.map((a) => (
            <li key={a.id} className="flex min-h-8 items-center gap-2">
              <span className="min-w-0 flex-1">
                <span className="tabular">{formatFecha(a.dia)}</span>
                <span className="ml-2 text-ink tabular">{formatQ(a.monto)}</span>
                {a.deCaja && <span> · salió de la caja</span>}
                <span> · {a.registradoPor}</span>
              </span>
              <Button
                variant="icon"
                size="sm"
                aria-label={`Quitar adelanto de ${formatQ(a.monto)}`}
                title="Quitar adelanto"
                onClick={() => setQuitando(a)}
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {abierto && <ModalAdelanto gasto={gasto} mes={mes} onClose={() => setAbierto(false)} />}
      {quitando && (
        <Confirmar
          titulo="Quitar adelanto"
          textoConfirmar="Quitar"
          peligro
          onCancelar={() => setQuitando(undefined)}
          onConfirmar={() => quitar(quitando)}
        >
          ¿Quitar el adelanto de {formatQ(quitando.monto)} del {formatFecha(quitando.dia)} a{" "}
          {gasto.nombre}?{quitando.deCaja && " El cuadre de ese día dejará de descontarlo."}
        </Confirmar>
      )}
    </div>
  );
}

function ModalAdelanto({
  gasto,
  mes,
  onClose,
}: Readonly<{
  gasto: GastoReporte;
  mes: string;
  onClose: () => void;
}>) {
  const router = useRouter();
  const toast = useToast();
  const manejarError = useErrorApi();
  const hoy = diaDeGuatemala(new Date());
  const [monto, setMonto] = useState("");
  const [dia, setDia] = useState(hoy);
  const [deCaja, setDeCaja] = useState(true);
  const [error, setError] = useState<string>();
  const [guardando, setGuardando] = useState(false);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    const r = adelantoSchema.safeParse({ mes, dia, monto, deCaja });
    if (!r.success) return setError(r.error.issues[0]?.message);
    setGuardando(true);
    try {
      await pedirApi("POST", `/api/gastos/${encodeURIComponent(gasto.id)}/adelantos`, r.data);
      toast(`Adelanto de ${formatQ(r.data.monto)} anotado`, "success");
      onClose();
      router.refresh();
    } catch (err) {
      if (err instanceof ErrorApi && (err.status === 400 || err.status === 409))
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
      title={`Adelanto: ${gasto.nombre}`}
      subtitle={`Total ${formatQ(gasto.monto)} · quedan ${formatQ(gasto.pendiente)}`}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="form-adelanto" disabled={guardando}>
            {guardando ? <LoaderCircle className="animate-spin" /> : <Save />}
            Guardar
          </Button>
        </>
      }
    >
      <form id="form-adelanto" onSubmit={guardar} noValidate className="flex flex-col gap-4">
        <Field label="Monto del adelanto (Q)" error={error}>
          {(id, d) => (
            <Input
              id={id}
              aria-describedby={d}
              autoFocus
              inputMode="decimal"
              placeholder="0.00"
              value={monto}
              onChange={(e) => {
                setMonto(e.target.value.replace(/[^0-9.]/g, ""));
                setError(undefined);
              }}
            />
          )}
        </Field>
        <Field label="Día">
          {(id, d) => (
            <Input
              id={id}
              aria-describedby={d}
              type="date"
              max={hoy}
              value={dia}
              onChange={(e) => setDia(e.target.value)}
            />
          )}
        </Field>
        <Checkbox
          label="El dinero salió de la caja (el cuadre de ese día lo descuenta)"
          checked={deCaja}
          onChange={setDeCaja}
        />
        <p className="flex items-center gap-2 text-small text-ink-muted">
          <HandCoins className="size-4" /> Así al final del mes se ve cuánto falta pagar.
        </p>
      </form>
    </Modal>
  );
}
