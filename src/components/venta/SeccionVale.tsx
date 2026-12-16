"use client";

import { useState } from "react";
import { LoaderCircle, TicketPercent, X } from "lucide-react";
import { Alert, Button, Field, InputDinero } from "@/components/ui";
import { formatQ } from "@/lib/format";
import { ErrorApi, postApi } from "@/lib/http";
import type { LineaCarrito, ValeDescuento } from "@/types/movimiento";
import { CamposAutorizacion, type AutorizoElegido } from "./CamposAutorizacion";

/**
 * Vale de descuento sobre el total de la compra. El empleado lo pone solo después de consultar
 * con Paola u Oscar: elige quién autorizó y el motivo. El servidor revisa que no deje la venta en
 * pérdida y solo responde sí o no (el empleado nunca ve costos ni ganancias).
 */
export function SeccionVale({
  lineas,
  vale,
  onVale,
  deshabilitado,
}: {
  lineas: LineaCarrito[];
  vale: ValeDescuento | null;
  onVale: (vale: ValeDescuento | null) => void;
  deshabilitado?: boolean;
}) {
  const [abierto, setAbierto] = useState(false);
  const [monto, setMonto] = useState("");
  const [por, setPor] = useState<AutorizoElegido>("");
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [revisando, setRevisando] = useState(false);

  if (vale) {
    return (
      <div className="mt-4 flex items-center justify-between gap-3 rounded-md border border-stock-ok/40 bg-stock-ok-bg px-4 py-2.5">
        <p className="flex items-center gap-2 text-small text-stock-ok-text">
          <TicketPercent className="size-4 shrink-0" />
          <span>
            <span className="font-semibold">Vale de descuento: - {formatQ(vale.monto)}</span>
            <span className="block">
              Autorizó {vale.autorizo} · {vale.motivo}
            </span>
          </span>
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onVale(null)}
          disabled={deshabilitado}
          aria-label="Quitar vale de descuento"
        >
          <X /> Quitar
        </Button>
      </div>
    );
  }

  if (!abierto) {
    return (
      <Button
        variant="outline"
        className="mt-4"
        onClick={() => setAbierto(true)}
        disabled={deshabilitado}
      >
        <TicketPercent /> Agregar vale de descuento
      </Button>
    );
  }

  async function aplicar() {
    const n = Number(monto);
    if (!(n > 0)) return setError("Escribe el monto del descuento");
    if (!por) return setError("Elige quién autorizó el descuento");
    if (motivo.trim().length < 3) return setError("Escribe el motivo del descuento");
    setError(null);
    setRevisando(true);
    try {
      await postApi("/api/ventas/vale", { lineas, monto: n });
      onVale({ monto: n, autorizo: por, motivo: motivo.trim() });
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : "No se pudo revisar el vale. Intenta de nuevo.");
    } finally {
      setRevisando(false);
    }
  }

  return (
    <div className="mt-4 flex flex-col gap-3 rounded-md border border-gold-500/40 bg-gold-50 px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-body font-semibold text-ink-strong">
          <TicketPercent className="size-4 text-gold-600" /> Vale de descuento
        </p>
        <button
          type="button"
          onClick={() => {
            setAbierto(false);
            setError(null);
          }}
          aria-label="Cerrar vale de descuento"
          className="flex size-7 items-center justify-center rounded-sm text-ink-muted hover:bg-gold-100"
        >
          <X className="size-4" />
        </button>
      </div>
      <p className="text-small text-ink-muted">
        Solo con autorización de Paola u Oscar. Se descuenta del total de la compra.
      </p>
      <Field label="Monto del descuento" className="w-48">
        {(id, desc) => (
          <InputDinero
            id={id}
            valor={monto}
            onValor={(v) => {
              setMonto(v);
              setError(null);
            }}
            aria-describedby={desc}
          />
        )}
      </Field>
      <CamposAutorizacion
        por={por}
        motivo={motivo}
        onPor={(v) => {
          setPor(v);
          setError(null);
        }}
        onMotivo={(v) => {
          setMotivo(v);
          setError(null);
        }}
        ejemplo="cliente frecuente, compra grande"
      />
      {error && <Alert tone="danger">{error}</Alert>}
      <div>
        <Button variant="dark" onClick={aplicar} disabled={revisando || deshabilitado}>
          {revisando ? <LoaderCircle className="animate-spin" /> : <TicketPercent />}
          Aplicar descuento
        </Button>
      </div>
    </div>
  );
}
