"use client";

import { useState } from "react";
import { Boxes, LoaderCircle, Minus, Plus } from "lucide-react";
import { Alert, Button, Field, Input, Modal, SegmentedControl, StockChip } from "@/components/ui";
import { formatQ } from "@/lib/format";
import {
  cantidadCon,
  etiquetaPresentacion,
  nombrePaquete,
  nombreSueltas,
  nombreUnidad,
  pluralPaquete,
  tieneUnidadPropia,
} from "@/lib/presentacion";
import { presentacionesPermitidas, tiposPermitidos, validarLinea } from "@/lib/reglas/carrito";
import { centavos } from "@/lib/reglas/dinero";
import { admiteMayoreo, calcularPrecio } from "@/lib/reglas/precios";
import { ETIQUETA_MOVIMIENTO, type TipoMovimiento } from "@/types/movimiento";
import type { Presentacion, ProductoVenta } from "@/types/producto";
import { ImagenProducto } from "./ImagenProducto";
import { useVenta } from "./VentaContext";

/** Pantalla 6: elegir tipo de movimiento, presentación y cantidad antes de agregar al carrito. */
export function ModalAgregar({
  producto,
  onClose,
}: {
  producto: ProductoVenta;
  onClose: () => void;
}) {
  const { agregar, abrirPaquete } = useVenta();
  const tipos = tiposPermitidos(producto);
  const presentaciones = presentacionesPermitidas(producto);
  const d = producto.disponibilidad;

  const [tipo, setTipo] = useState<TipoMovimiento>("venta");
  const [presentacion, setPresentacion] = useState<Presentacion>(
    presentaciones.includes("paquete") && d.sinSueltas && !d.sinPaquetes ? "paquete" : "unidad",
  );
  const [cantidad, setCantidad] = useState(1);
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [abriendo, setAbriendo] = useState(false);

  const precio = calcularPrecio(producto, presentacion, cantidad);
  const total = centavos(precio.unitario * cantidad);
  // Mayoreo de la presentación elegida: por unidad o por caja/bolsa/…
  const m = presentacion === "unidad" ? producto.mayoreo : producto.fraccionable?.mayoreoPaquete;
  const muestraMayoreo = !!m && admiteMayoreo(producto);
  const paquete = nombrePaquete(producto).toLowerCase();
  const enQue = presentacion === "unidad" ? "por unidad" : `por ${paquete}`;

  const sinStockPresentacion = producto.fraccionable
    ? presentacion === "unidad"
      ? d.sinSueltas
      : d.sinPaquetes
    : d.agotado;

  function confirmar() {
    const linea = {
      productoId: producto.id,
      tipo,
      presentacion,
      cantidad,
      motivo: motivo.trim() || undefined,
    };
    const msg = validarLinea(linea, producto);
    if (msg) return setError(msg);
    agregar(linea);
    onClose();
  }

  // Cuántas cajas abrir (el Empleado no ve cuántas hay: si pide de más, el servidor avisa).
  const [aAbrir, setAAbrir] = useState(1);
  async function abrir() {
    setAbriendo(true);
    if (await abrirPaquete(producto.id, aAbrir)) setAAbrir(1);
    setAbriendo(false);
  }
  const botonAbrir = (
    <div className="flex items-center gap-1.5">
      <Button
        type="button"
        size="sm"
        variant="icon"
        aria-label={`Abrir menos ${pluralPaquete(nombrePaquete(producto)).toLowerCase()}`}
        onClick={() => setAAbrir((n) => Math.max(1, n - 1))}
        disabled={aAbrir <= 1 || abriendo}
      >
        <Minus />
      </Button>
      <span className="w-6 text-center font-semibold tabular" aria-live="polite">
        {aAbrir}
      </span>
      <Button
        type="button"
        size="sm"
        variant="icon"
        aria-label={`Abrir más ${pluralPaquete(nombrePaquete(producto)).toLowerCase()}`}
        onClick={() => setAAbrir((n) => Math.min(99, n + 1))}
        disabled={abriendo}
      >
        <Plus />
      </Button>
      <Button size="sm" variant="outline" onClick={abrir} disabled={abriendo}>
        {abriendo ? <LoaderCircle className="animate-spin" /> : <Boxes />}
        Abrir {cantidadCon(producto, "paquete", aAbrir)}
      </Button>
    </div>
  );

  return (
    <Modal
      open
      onClose={onClose}
      title="Agregar al carrito"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={confirmar} disabled={sinStockPresentacion}>
            Agregar al carrito
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="flex items-center gap-3">
          <ImagenProducto
            categoria={producto.categoria}
            nombre={producto.nombre}
            imagenUrl={producto.imagenUrl}
            className="size-14 shrink-0 rounded-md"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-body font-semibold text-ink-strong">{producto.nombre}</p>
            <p className="text-small text-ink-muted tabular">{producto.codigo}</p>
          </div>
          <StockChip nivel={d.nivel} disponible={d.agotado ? 0 : 1} />
        </div>

        {tipos.length > 1 && (
          <div className="flex flex-col gap-1.5">
            <span className="text-small font-medium text-ink">Tipo de movimiento</span>
            <SegmentedControl
              ariaLabel="Tipo de movimiento"
              value={tipo}
              onChange={(v) => {
                setTipo(v);
                setError(null);
              }}
              options={tipos.map((t) => ({ value: t, label: ETIQUETA_MOVIMIENTO[t] }))}
              className="w-full"
            />
            {tipo !== "venta" && (
              <p className="text-small text-ink-muted">
                {tipo === "consumo_interno"
                  ? "El negocio usa este insumo: descuenta del stock pero no es una venta."
                  : "Producto dañado o vencido: descuenta del stock, no es venta ni gasto."}
              </p>
            )}
          </div>
        )}

        {presentaciones.length > 1 && producto.fraccionable && (
          <div className="flex flex-col gap-1.5">
            <span className="text-small font-medium text-ink">Presentación</span>
            <SegmentedControl
              ariaLabel="Presentación"
              value={presentacion}
              onChange={setPresentacion}
              options={[
                { value: "unidad", label: etiquetaPresentacion(producto, "unidad") },
                {
                  value: "paquete",
                  label: `${etiquetaPresentacion(producto, "paquete")} (${
                    tieneUnidadPropia(producto)
                      ? cantidadCon(producto, "unidad", producto.fraccionable.unidadesPorPaquete)
                      : `${producto.fraccionable.unidadesPorPaquete} u.`
                  })`,
                },
              ]}
              className="w-full"
            />
            <p className="text-small text-ink-muted tabular">
              {formatQ(producto.precio)} por {nombreUnidad(producto).toLowerCase()} ·{" "}
              {formatQ(producto.fraccionable.precioPaquete)} por {paquete}
            </p>
          </div>
        )}

        <div className="flex items-end justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <span id="cantidad-label" className="text-small font-medium text-ink">
              Cantidad
              {presentacion === "unidad" && tieneUnidadPropia(producto) && (
                <> ({pluralPaquete(nombreUnidad(producto)).toLowerCase()})</>
              )}
            </span>
            <div
              className="flex items-center gap-1.5"
              role="group"
              aria-labelledby="cantidad-label"
            >
              <Button
                variant="icon"
                aria-label="Menos"
                onClick={() => setCantidad((c) => Math.max(1, c - 1))}
              >
                <Minus />
              </Button>
              <Input
                aria-labelledby="cantidad-label"
                inputMode="numeric"
                value={cantidad}
                onChange={(e) => {
                  const n = parseInt(e.target.value.replace(/\D/g, ""), 10);
                  setCantidad(Number.isNaN(n) ? 1 : Math.min(n, 10_000));
                }}
                className="w-16 text-center tabular"
              />
              <Button
                variant="icon"
                aria-label="Más"
                onClick={() => setCantidad((c) => Math.min(c + 1, 10_000))}
              >
                <Plus />
              </Button>
            </div>
          </div>
          <div className="text-right">
            <p className="text-small text-ink-muted">
              {tipo === "venta" ? "Total" : "No suma a la venta"}
            </p>
            <p className="text-kpi font-semibold text-ink-strong tabular">
              {tipo === "venta" ? formatQ(total) : formatQ(0)}
            </p>
          </div>
        </div>

        {muestraMayoreo && m && tipo === "venta" && (
          <Alert tone="info">
            {precio.mayoreo
              ? `Mayoreo: el precio cambió de ${formatQ(precio.normal)} a ${formatQ(precio.unitario)} ${enQue}.`
              : `Desde ${cantidadCon(producto, presentacion, m.desde)}, el precio baja de ${formatQ(precio.normal)} a ${formatQ(m.precio)} ${enQue}.`}
          </Alert>
        )}

        {producto.fraccionable && presentacion === "unidad" && d.sinSueltas && (
          <Alert tone="warning" action={!d.sinPaquetes && botonAbrir}>
            {d.sinPaquetes
              ? `No quedan ${nombreSueltas(producto)} ni ${pluralPaquete(nombrePaquete(producto)).toLowerCase()} sin abrir.`
              : `No quedan ${nombreSueltas(producto)}.`}
          </Alert>
        )}
        {producto.fraccionable && presentacion === "unidad" && !d.sinSueltas && !d.sinPaquetes && (
          <p className="flex items-center justify-between gap-3 text-small text-ink-muted">
            ¿No alcanza lo que hay suelto?
            {botonAbrir}
          </p>
        )}
        {producto.fraccionable && presentacion === "paquete" && d.sinPaquetes && (
          <Alert tone="warning">
            No quedan {pluralPaquete(nombrePaquete(producto)).toLowerCase()} sin abrir.
          </Alert>
        )}
        {!producto.fraccionable && d.agotado && (
          <Alert tone="warning">Este producto está agotado.</Alert>
        )}

        {tipo !== "venta" && (
          <Field
            label={tipo === "merma" ? "Motivo de la merma" : "Motivo (opcional)"}
            error={error && tipo === "merma" ? error : undefined}
          >
            {(id, desc) => (
              <Input
                id={id}
                value={motivo}
                maxLength={200}
                placeholder={
                  tipo === "merma"
                    ? "Ej. dañado, vencido, roto, humedad"
                    : "Ej. para imprimir en el cíber"
                }
                onChange={(e) => setMotivo(e.target.value)}
                invalid={!!error && tipo === "merma"}
                aria-describedby={desc}
              />
            )}
          </Field>
        )}
        {error && tipo === "venta" && <Alert tone="danger">{error}</Alert>}
      </div>
    </Modal>
  );
}
