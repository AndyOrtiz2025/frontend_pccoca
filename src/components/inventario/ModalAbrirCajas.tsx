"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Boxes, LoaderCircle, Minus, Plus } from "lucide-react";
import { Button, Field, Input, Modal, useToast } from "@/components/ui";
import { useGuardar } from "@/hooks/useGuardar";
import { postApi } from "@/lib/http";
import {
  cantidadCon,
  capitalizar,
  conArticulo,
  concordar,
  nombrePaquete,
  pluralPaquete,
} from "@/lib/presentacion";
import { describirStock } from "@/lib/reglas/productos";
import type { Producto } from "@/types/producto";

/**
 * "Abrir cajas": pasa cajas cerradas de bodega al estante para venderlas por unidad.
 * Paola y Oscar eligen cuántas; no es venta ni gasto, solo cambia dónde están.
 */
export function ModalAbrirCajas({
  producto: p,
  onClose,
}: {
  producto: Producto;
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const cerradas = p.stock.tipo === "fraccionable" ? p.stock.paquetes : 0;
  const porCaja = p.fraccionable?.unidadesPorPaquete ?? 1;
  const [cantidad, setCantidad] = useState(1);
  const { guardando, error, setError, guardar: intentar } = useGuardar();
  const caja = nombrePaquete(p).toLowerCase();
  const cajas = pluralPaquete(nombrePaquete(p)).toLowerCase();
  const nombre = nombrePaquete(p);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > cerradas) {
      return setError(`Puedes abrir de 1 a ${cerradas}`);
    }
    const ok = await intentar(() =>
      postApi(`/api/productos/${encodeURIComponent(p.id)}/abrir-paquete`, { cantidad }),
    );
    if (!ok) return;
    toast(
      `Se ${cantidad === 1 ? "abrió" : "abrieron"} ${cantidadCon(p, "paquete", cantidad)}: ${cantidadCon(p, "unidad", cantidad * porCaja)} más a la venta`,
      "success",
    );
    onClose();
    router.refresh();
  }

  const cambiar = (n: number) => {
    setCantidad(Math.min(Math.max(1, n), Math.max(1, cerradas)));
    setError(null);
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Abrir ${cajas}`}
      subtitle={`${p.nombre} · Hay ${describirStock(p)}`}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="form-abrir-cajas" disabled={guardando || cerradas === 0}>
            {guardando ? <LoaderCircle className="animate-spin" /> : <Boxes />}
            Abrir {cantidadCon(p, "paquete", cantidad)}
          </Button>
        </>
      }
    >
      <form id="form-abrir-cajas" onSubmit={guardar} noValidate className="flex flex-col gap-4">
        <p className="text-small text-ink-muted">
          {capitalizar(conArticulo(nombre, true))} {concordar("abiert", nombre, true)} pasan al
          estante: cada {caja} trae {cantidadCon(p, "unidad", porCaja)}.
        </p>
        <Field
          label={`¿${concordar("Cuánt", nombre, true)} ${cajas} abres?`}
          error={error ?? undefined}
        >
          {(id, d) => (
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="icon"
                aria-label="Menos"
                onClick={() => cambiar(cantidad - 1)}
              >
                <Minus />
              </Button>
              <Input
                id={id}
                aria-describedby={d}
                inputMode="numeric"
                value={cantidad}
                onChange={(e) => {
                  const n = parseInt(e.target.value.replace(/\D/g, ""), 10);
                  cambiar(Number.isNaN(n) ? 1 : n);
                }}
                className="w-20 text-center tabular"
              />
              <Button
                type="button"
                variant="icon"
                aria-label="Más"
                onClick={() => cambiar(cantidad + 1)}
              >
                <Plus />
              </Button>
              <span className="ml-2 text-small text-ink-muted">de {cerradas} en bodega</span>
            </div>
          )}
        </Field>
        <p className="bg-gray-50 rounded-md px-3 py-2 text-small text-ink">
          Quedarán <strong>{cantidadCon(p, "paquete", cerradas - cantidad)}</strong> en bodega.
        </p>
      </form>
    </Modal>
  );
}
