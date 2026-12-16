"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Confirmar,
  Field,
  Input,
  SegmentedControl,
  TelefonoInput,
  useToast,
} from "@/components/ui";
import { useErrorApi } from "@/hooks/useErrorApi";
import { formatQ } from "@/lib/format";
import { ErrorApi, postApi } from "@/lib/http";
import { centavos } from "@/lib/reglas/dinero";
import { describirProceso, porCobrar } from "@/lib/reglas/procesos";
import { entregaSchema } from "@/schemas/caja.schema";
import type { EnProceso } from "@/types/proceso";

type Pago = "todo" | "despues";

const soloDinero = (v: string) => v.replace(/[^0-9.]/g, "");

/**
 * "¿El cliente ya lo recogió?": recuerda cuánto cobrar y marca el trámite o servicio como
 * entregado. Si no paga todo, lo que falta se carga a su cuenta de Pendientes. Se usa en
 * Seguimiento y en el Dashboard.
 */
export function ConfirmarEntrega({
  proceso,
  onCerrar,
  onEntregado,
}: {
  proceso: EnProceso;
  onCerrar: () => void;
  onEntregado?: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const manejarError = useErrorApi();
  const falta = proceso.cobro ? porCobrar(proceso.cobro) : 0;
  const [pago, setPago] = useState<Pago>("todo");
  const [pagaAhora, setPagaAhora] = useState("");
  const [cuenta, setCuenta] = useState(
    proceso.cliente.nombre === "Sin nombre" ? "" : proceso.cliente.nombre,
  );
  const [telefono, setTelefono] = useState(proceso.cliente.telefono ?? "");
  const [error, setError] = useState<string>();
  const queda = centavos(falta - (Number(pagaAhora) || 0));

  async function entregar() {
    let cuerpo;
    if (pago === "despues") {
      const r = entregaSchema.safeParse({
        pagaraDespues: true,
        pagaAhora,
        nuevaCuenta: cuenta,
        telefono,
      });
      if (!r.success) return setError(r.error.issues[0]?.message);
      if ((r.data.pagaAhora ?? 0) >= falta) return setError("Si paga todo ahora, elige Pagó todo");
      cuerpo = r.data;
    }
    try {
      await postApi(`/api/procesos/${encodeURIComponent(proceso.id)}/entregar`, cuerpo);
      toast(
        cuerpo
          ? `Entregado a ${proceso.cliente.nombre}: ${formatQ(queda)} quedaron en Pendientes`
          : `Entregado a ${proceso.cliente.nombre}`,
        "success",
      );
      onEntregado?.();
      onCerrar();
      router.refresh(); // vuelve a pedir la lista y los contadores al servidor
    } catch (e) {
      if (e instanceof ErrorApi && (e.status === 400 || e.status === 409)) setError(e.message);
      else manejarError(e);
    }
  }

  return (
    <Confirmar
      titulo="¿El cliente ya lo recogió?"
      textoConfirmar="Sí, marcar entregado"
      onCancelar={onCerrar}
      onConfirmar={entregar}
    >
      <p>
        <strong>{proceso.cliente.nombre}</strong> · {describirProceso(proceso)}
      </p>
      {proceso.cobro ? (
        <p className="mt-2 text-body">
          Cobra <strong className="tabular">{formatQ(falta)}</strong> antes de entregar.
        </p>
      ) : (
        <p className="mt-2 text-body text-stock-low-text">
          {proceso.responsable === "paola" ? "Paola" : "Oscar"} aún no dice cuánto cobrar.
          Pregúntale antes de entregar.
        </p>
      )}
      {falta > 0 && (
        <div className="mt-3 flex flex-col gap-3">
          <SegmentedControl
            ariaLabel="¿Cómo paga?"
            value={pago}
            onChange={(v) => {
              setPago(v);
              setError(undefined);
            }}
            options={[
              { value: "todo", label: "Pagó todo" },
              { value: "despues", label: "Pagará después" },
            ]}
          />
          {pago === "despues" && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="¿Cuánto paga ahora? (Q)" hint="Puede ser 0">
                  {(id, desc) => (
                    <Input
                      id={id}
                      aria-describedby={desc}
                      inputMode="decimal"
                      placeholder="0.00"
                      value={pagaAhora}
                      onChange={(e) => {
                        setPagaAhora(soloDinero(e.target.value));
                        setError(undefined);
                      }}
                    />
                  )}
                </Field>
                <Field label="Teléfono (opcional)">
                  {(id, desc) => (
                    <TelefonoInput
                      id={id}
                      aria-describedby={desc}
                      value={telefono}
                      onChange={setTelefono}
                    />
                  )}
                </Field>
              </div>
              <Field
                label="Cliente en Pendientes"
                hint="Si ya tiene cuenta con ese nombre, se usa esa; si no, se crea"
              >
                {(id, desc) => (
                  <Input
                    id={id}
                    aria-describedby={desc}
                    maxLength={100}
                    value={cuenta}
                    onChange={(e) => {
                      setCuenta(e.target.value);
                      setError(undefined);
                    }}
                  />
                )}
              </Field>
              <p className="text-body">
                Quedan <strong className="tabular">{formatQ(Math.max(queda, 0))}</strong> en
                Pendientes: cuando los pague, se registra el abono en su cuenta.
              </p>
            </>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="mt-2 text-small text-stock-out">
          {error}
        </p>
      )}
      <p className="mt-2 text-ink-muted">
        Al confirmar, desaparece de Seguimiento. Esto no se puede deshacer.
      </p>
    </Confirmar>
  );
}
