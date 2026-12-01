"use client";

import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { Button, Chip, SearchInput } from "@/components/ui";
import { formatFecha } from "@/lib/fechas";
import { formatQ } from "@/lib/format";
import { normalizar } from "@/lib/reglas/busqueda";
import { nombreNivel } from "@/lib/stock";
import type { Presentacion } from "@/types/producto";
import type { ProductoDeProveedor } from "@/types/proveedor";

const TONO = {
  critico: "bg-stock-out-bg text-stock-out-text",
  bajo: "bg-stock-low-bg text-stock-low-text",
  ok: "bg-stock-ok-bg text-stock-ok-text",
} as const;

/** "caja", "bolsa" o "unidad". */
const porQue = (p: Pick<ProductoDeProveedor, "presentacion" | "nombrePaquete">) =>
  p.presentacion === "paquete" ? (p.nombrePaquete ?? "Paquete").toLowerCase() : "unidad";

/**
 * Todo lo que se le compra a un proveedor: último costo que nos dio (y cuándo), el semáforo y
 * lo que cobraron otros proveedores. En Nuevo pedido cada uno tiene su botón para agregarlo.
 */
export function ProductosDeProveedor({
  productos,
  enLista,
  onAgregar,
  vacio,
}: {
  productos: ProductoDeProveedor[];
  /** Productos que ya están en el pedido (muestran "Agregado"). */
  enLista?: Set<string>;
  onAgregar?: (productoId: string, presentacion: Presentacion) => void;
  vacio: string;
}) {
  const [consulta, setConsulta] = useState("");
  const q = normalizar(consulta);
  const visibles = productos.filter((p) => !q || normalizar(`${p.nombre} ${p.codigo}`).includes(q));

  if (productos.length === 0) {
    return <p className="px-4 py-4 text-small text-ink-muted">{vacio}</p>;
  }
  return (
    <div className="flex flex-col">
      {productos.length > 5 && (
        <div className="px-4 pt-3 pb-2">
          <SearchInput
            aria-label="Buscar en lo que le compras"
            placeholder="Buscar producto"
            value={consulta}
            onChange={(e) => setConsulta(e.target.value)}
          />
        </div>
      )}
      {visibles.length === 0 ? (
        <p className="px-4 py-4 text-small text-ink-muted">Nada con esa búsqueda.</p>
      ) : (
        <ul
          aria-label="Productos que le compras"
          className="max-h-[420px] divide-y divide-gray-200 overflow-y-auto"
        >
          {visibles.map((p) => {
            const agregado = enLista?.has(p.productoId);
            return (
              <li key={p.productoId} className="flex items-center gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 font-medium text-ink-strong">
                    <span className="truncate">{p.nombre}</span>
                    <Chip tono={TONO[p.nivel]}>{nombreNivel(p.nivel, p.agotado ? 0 : 1)}</Chip>
                  </p>
                  <p className="text-small text-ink-muted">
                    {p.costo === undefined
                      ? "Sin costo registrado"
                      : p.fecha
                        ? `Último: ${formatQ(p.costo)} por ${porQue(p)} · ${formatFecha(p.fecha)}`
                        : `Costo guardado: ${formatQ(p.costo)} por ${porQue(p)} (aún no le compras)`}
                  </p>
                  {p.otros.map((o) => (
                    <p key={o.proveedorId} className="text-small text-ink-muted">
                      También a {o.proveedor}:{" "}
                      <span
                        className={
                          p.costo !== undefined && o.costo < p.costo
                            ? "font-semibold text-stock-ok-text"
                            : undefined
                        }
                      >
                        {formatQ(o.costo)}
                      </span>{" "}
                      · {formatFecha(o.fecha)}
                    </p>
                  ))}
                </div>
                {onAgregar &&
                  (agregado ? (
                    <span className="flex items-center gap-1 text-small font-semibold text-stock-ok-text">
                      <Check className="size-4" /> Agregado
                    </span>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      aria-label={`Agregar ${p.nombre} al pedido`}
                      onClick={() => onAgregar(p.productoId, p.presentacion)}
                    >
                      <Plus />
                    </Button>
                  ))}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
