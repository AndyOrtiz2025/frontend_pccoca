"use client";

import { History } from "lucide-react";
import { Field, Input, SegmentedControl } from "@/components/ui";
import { formatFecha } from "@/lib/fechas";
import { formatPrecio } from "@/lib/format";
import { precioDesdeFormulario } from "@/lib/reglas/tramites";
import { precioTramiteSchema } from "@/schemas/tramite.schema";
import type { CambioPrecio, Precio } from "@/types/tramite";

export type TipoPrecio = "fijo" | "rango" | "pendiente";

const soloDinero = (v: string) => v.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");
const num = (v: string) => (v.trim() === "" ? NaN : Number(v));

export interface ValoresPrecio {
  tipo: TipoPrecio;
  monto: string;
  montoMax: string;
  nota: string;
}

/** Valores del formulario a partir del precio guardado (o vacíos si es nuevo). */
export function valoresDePrecio(precio?: Precio): ValoresPrecio {
  return {
    tipo: !precio
      ? "fijo"
      : precio.monto === null
        ? "pendiente"
        : precio.montoMax !== undefined
          ? "rango"
          : "fijo",
    monto: precio?.monto != null ? String(precio.monto) : "",
    montoMax: precio?.montoMax !== undefined ? String(precio.montoMax) : "",
    nota: precio?.nota ?? "",
  };
}

/** Lo que se manda al servidor según el tipo de precio. */
export function precioDelFormulario(v: ValoresPrecio) {
  if (v.tipo === "pendiente") return { tipo: v.tipo };
  if (v.tipo === "rango") return { tipo: v.tipo, monto: num(v.monto), montoMax: num(v.montoMax) };
  return { tipo: v.tipo, monto: num(v.monto) };
}

/**
 * Precio fijo, por rango o por confirmar, con nota opcional y "Así lo verá el empleado".
 * Lo usan el catálogo de trámites (Paola) y el de servicios técnicos (Oscar).
 */
export function CamposPrecio({
  valores,
  onCambio,
  errores,
  textoPendiente,
  vistaPendiente,
  explicacionPendiente,
  ejemploNota,
}: {
  valores: ValoresPrecio;
  onCambio: (v: Partial<ValoresPrecio>) => void;
  errores: Record<string, string | undefined>;
  /** "Por confirmar" (trámites) o "Según revisión" (servicios). */
  textoPendiente: string;
  /** Lo que le sale al empleado cuando no hay precio: "Pendiente" o "Según revisión". */
  vistaPendiente: string;
  explicacionPendiente: string;
  ejemploNota: string;
}) {
  const { tipo, monto, montoMax, nota } = valores;
  const vistaPrevia = precioTramiteSchema.safeParse(precioDelFormulario(valores));
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-small font-semibold text-ink-strong">Precio</h3>
        <SegmentedControl
          ariaLabel="Tipo de precio"
          value={tipo}
          onChange={(v) => onCambio({ tipo: v })}
          options={[
            { value: "fijo", label: "Fijo" },
            { value: "rango", label: "Rango" },
            { value: "pendiente", label: textoPendiente },
          ]}
        />
      </div>
      {tipo !== "pendiente" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field
            label={tipo === "rango" ? "Desde (Q)" : "Precio (Q)"}
            error={errores["precio.monto"]}
          >
            {(id, d) => (
              <Input
                id={id}
                aria-describedby={d}
                inputMode="decimal"
                placeholder="0.00"
                value={monto}
                invalid={!!errores["precio.monto"]}
                onChange={(e) => onCambio({ monto: soloDinero(e.target.value) })}
              />
            )}
          </Field>
          {tipo === "rango" && (
            <Field label="Hasta (Q)" error={errores["precio.montoMax"]}>
              {(id, d) => (
                <Input
                  id={id}
                  aria-describedby={d}
                  inputMode="decimal"
                  placeholder="0.00"
                  value={montoMax}
                  invalid={!!errores["precio.montoMax"]}
                  onChange={(e) => onCambio({ montoMax: soloDinero(e.target.value) })}
                />
              )}
            </Field>
          )}
        </div>
      )}
      {tipo === "pendiente" && <p className="text-small text-ink-muted">{explicacionPendiente}</p>}
      <Field label="Nota del precio (opcional)" error={errores.nota}>
        {(id, d) => (
          <Input
            id={id}
            aria-describedby={d}
            maxLength={160}
            placeholder={ejemploNota}
            value={nota}
            onChange={(e) => onCambio({ nota: e.target.value })}
          />
        )}
      </Field>
      {vistaPrevia.success && (
        <p className="rounded-md bg-gray-100 px-3 py-2 text-small text-ink">
          Así lo verá el empleado:{" "}
          <strong className="text-ink-strong">
            {tipo === "pendiente"
              ? vistaPendiente
              : formatPrecio(precioDesdeFormulario({ precio: vistaPrevia.data }))}
          </strong>
          {nota.trim() && <span className="text-ink-muted"> · {nota.trim()}</span>}
        </p>
      )}
    </>
  );
}

/** Historial de cambios de precio: fecha, quién y de cuánto a cuánto. */
export function CambiosPrecio({ cambios }: { cambios: CambioPrecio[] }) {
  if (cambios.length === 0) return null;
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className="flex items-center gap-1.5 text-small font-semibold text-ink-strong">
        <History className="size-4" /> Cambios de precio
      </h3>
      <ul className="flex flex-col gap-1 text-small text-ink">
        {cambios.map((c, i) => (
          <li key={i}>
            {formatFecha(c.fecha)} · {c.por}: {formatPrecio(c.antes)} →{" "}
            <strong>{formatPrecio(c.ahora)}</strong>
          </li>
        ))}
      </ul>
    </section>
  );
}
