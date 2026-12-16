"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, LoaderCircle, Trash2 } from "lucide-react";
import { Button, Field, Input, Modal, useToast } from "@/components/ui";
import { useGuardar } from "@/hooks/useGuardar";
import { formatQ } from "@/lib/format";
import { pedirApi, postApi } from "@/lib/http";
import { nombrePaquete } from "@/lib/presentacion";
import { vendeCaja } from "@/lib/reglas/inventario";
import { unidadesAnteriores } from "@/lib/reglas/lotes";
import type { Producto } from "@/types/producto";

const soloDinero = (v: string) => v.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");
const txt = (n?: number) => (n === undefined ? "" : String(n));

/**
 * Precio que entra solo cuando se vendan las unidades de compras anteriores (lo primero que
 * entró es lo primero que sale). Se puede cambiar o quitar; el precio de hoy no se toca.
 */
export function ModalPrecioProgramado({
  producto: p,
  onClose,
}: {
  producto: Producto;
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const pp = p.precioProgramado;
  const conCaja = vendeCaja(p);
  const caja = nombrePaquete(p).toLowerCase();
  const quedan = unidadesAnteriores(p);
  const [precio, setPrecio] = useState(txt(pp?.precio));
  const [precioCaja, setPrecioCaja] = useState(txt(pp?.precioPaquete));
  const { guardando, error, setError, guardar: intentar } = useGuardar();
  const url = `/api/productos/${encodeURIComponent(p.id)}/precio`;

  async function guardar(e: FormEvent) {
    e.preventDefault();
    const cambios = [
      { presentacion: "unidad" as const, valor: precio },
      ...(conCaja ? [{ presentacion: "paquete" as const, valor: precioCaja }] : []),
    ].filter((c) => c.valor.trim() !== "");
    if (cambios.length === 0) return setError("Escribe el precio nuevo");
    if (cambios.some((c) => !(Number(c.valor) > 0)))
      return setError("El precio debe ser mayor a 0");
    const ok = await intentar(async () => {
      for (const c of cambios) {
        await postApi(url, {
          presentacion: c.presentacion,
          precio: Number(c.valor),
          cuando: "al_acabarse",
        });
      }
    });
    if (!ok) return;
    toast(
      quedan > 0
        ? `${p.nombre}: el precio nuevo entra cuando se acaben las ${quedan} anteriores`
        : `${p.nombre}: ya no quedaban anteriores, el precio nuevo entró de una vez`,
      "success",
    );
    onClose();
    router.refresh();
  }

  async function quitar() {
    if (!(await intentar(() => pedirApi("DELETE", url)))) return;
    toast(`${p.nombre}: se quitó el precio programado`, "success");
    onClose();
    router.refresh();
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Precio programado"
      subtitle={p.nombre}
      size="sm"
      footer={
        <>
          {pp && (
            <Button variant="secondary" className="mr-auto" onClick={quitar} disabled={guardando}>
              <Trash2 /> Quitar
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="form-precio-programado" disabled={guardando}>
            {guardando ? <LoaderCircle className="animate-spin" /> : <CalendarClock />}
            Guardar
          </Button>
        </>
      }
    >
      <form
        id="form-precio-programado"
        onSubmit={guardar}
        noValidate
        className="flex flex-col gap-4"
      >
        <p className="bg-gray-50 rounded-md px-3 py-2 text-small text-ink">
          Hoy se vende a <strong className="tabular">{formatQ(p.precio)}</strong>
          {conCaja && p.fraccionable && (
            <>
              {" "}
              (<span className="tabular">{formatQ(p.fraccionable.precioPaquete)}</span> la {caja})
            </>
          )}
          . Quedan <strong>{quedan}</strong> de compras anteriores: cuando se vendan, entra el
          precio nuevo solo y te llega un aviso.
        </p>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Precio nuevo por unidad (Q)">
            {(id, d) => (
              <Input
                id={id}
                aria-describedby={d}
                inputMode="decimal"
                placeholder={p.precio.toFixed(2)}
                value={precio}
                onChange={(e) => {
                  setPrecio(soloDinero(e.target.value));
                  setError(null);
                }}
              />
            )}
          </Field>
          {conCaja && (
            <Field label={`Precio nuevo por ${caja} (Q)`}>
              {(id, d) => (
                <Input
                  id={id}
                  aria-describedby={d}
                  inputMode="decimal"
                  placeholder={p.fraccionable?.precioPaquete.toFixed(2)}
                  value={precioCaja}
                  onChange={(e) => {
                    setPrecioCaja(soloDinero(e.target.value));
                    setError(null);
                  }}
                />
              )}
            </Field>
          )}
        </div>
        {error && (
          <p role="alert" className="text-small text-stock-out">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}
