"use client";

import { cn } from "@/lib/cn";
import { useState } from "react";
import { AlertTriangle, Boxes, Download, PackageX, Tag, TrendingDown } from "lucide-react";
import {
  Button,
  Card,
  Chip,
  KpiCard,
  SearchInput,
  Table,
  TBody,
  Tabs,
  Td,
  Th,
  THead,
  Tr,
  ENCABEZADO_SECCION,
  ENCABEZADO_PESTANAS,
} from "@/components/ui";
import { descargarArchivo } from "@/lib/compartir";
import { diaDeGuatemala, formatFecha } from "@/lib/fechas";
import { formatQ } from "@/lib/format";
import { normalizar } from "@/lib/reglas/busqueda";
import { ETIQUETA_CATEGORIA } from "@/types/producto";
import type { Inventario } from "@/types/inventario";

type Pestana = "todos" | "bajo" | "agotado";

const CHIP = {
  agotado: { texto: "Agotado", tono: "bg-stock-out-bg text-stock-out-text" },
  critico: { texto: "Bajo", tono: "bg-stock-out-bg text-stock-out-text" },
  bajo: { texto: "Medio", tono: "bg-stock-low-bg text-stock-low-text" },
  ok: { texto: "Alto", tono: "bg-stock-ok-bg text-stock-ok-text" },
} as const;

/** Pantalla 28: cuánto hay en bodega, cuánto vale y las mermas del mes. */
export function VistaInventario({ inventario: inv }: { inventario: Inventario }) {
  const [pestana, setPestana] = useState<Pestana>("todos");
  const [consulta, setConsulta] = useState("");
  const variasCategorias = new Set(inv.filas.map((f) => f.categoria)).size > 1;

  const q = normalizar(consulta);
  const visibles = inv.filas
    .filter((f) =>
      pestana === "agotado"
        ? f.unidades <= 0
        : pestana === "bajo"
          ? f.nivel === "critico" && f.unidades > 0
          : true,
    )
    .filter((f) => !q || normalizar(`${f.nombre} ${f.codigo}`).includes(q));

  function exportar() {
    const celda = (v?: string | number) => {
      const t = v === undefined ? "" : String(v);
      const s = /^[=+\-@]/.test(t) ? `'${t}` : t;
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const filas = [
      [
        "Código",
        "Producto",
        "Línea",
        "Unidades",
        "Detalle",
        "Costo",
        "Precio",
        "Valor a costo",
        "Valor a precio",
      ],
      ...inv.filas.map((f) => [
        f.codigo,
        f.nombre,
        ETIQUETA_CATEGORIA[f.categoria],
        f.unidades,
        f.detalle,
        f.costo?.toFixed(2),
        f.precio.toFixed(2),
        f.valorCosto.toFixed(2),
        f.valorPrecio.toFixed(2),
      ]),
    ];
    descargarArchivo(
      new Blob(["﻿" + filas.map((f) => f.map(celda).join(",")).join("\r\n")], {
        type: "text/csv;charset=utf-8",
      }),
      `inventario-${inv.dueno}-${diaDeGuatemala(new Date())}.csv`,
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-body text-ink-muted">
          Lo que hay en bodega y cuánto vale. Para cambiar precios o stock, entra al producto.
        </p>
        <Button variant="outline" onClick={exportar}>
          <Download /> Exportar
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4 [&>*:last-child:nth-child(odd)]:col-span-2 xl:[&>*:last-child:nth-child(odd)]:col-span-1">
        <KpiCard
          label="Valor a costo"
          value={formatQ(inv.valorCosto)}
          detail={`${inv.unidades} unidades en bodega`}
          icon={<Boxes />}
        />
        <KpiCard
          label="Valor a precio de venta"
          value={formatQ(inv.valorPrecio)}
          detail={`Si se vendiera todo: ${formatQ(inv.valorPrecio - inv.valorCosto)} de ganancia`}
          icon={<Tag />}
        />
        <KpiCard
          label="Stock bajo o agotado"
          value={`${inv.conteo.bajo + inv.conteo.agotado}`}
          detail={`${inv.conteo.agotado} agotado${inv.conteo.agotado === 1 ? "" : "s"} · ${inv.conteo.ok} bien`}
          icon={<PackageX />}
        />
        <KpiCard
          label="Mermas del mes"
          value={formatQ(inv.mermas.valor)}
          detail={`${inv.mermas.lista.length} registro${inv.mermas.lista.length === 1 ? "" : "s"} (a precio de venta)`}
          icon={<TrendingDown />}
        />
      </div>

      {inv.sinCosto > 0 && (
        <p className="flex items-start gap-2 rounded-sm bg-stock-low-bg px-3 py-2 text-small text-stock-low-text">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          {inv.sinCosto} producto{inv.sinCosto === 1 ? "" : "s"} con stock no tiene
          {inv.sinCosto === 1 ? "" : "n"} costo: no se suma
          {inv.sinCosto === 1 ? "" : "n"} al valor a costo.
        </p>
      )}

      <Card className="min-w-0">
        <div className={cn("px-4 pt-3", ENCABEZADO_PESTANAS)}>
          <Tabs
            ariaLabel="Estado del stock"
            value={pestana}
            onChange={setPestana}
            items={[
              { value: "todos", label: "Todos", count: inv.filas.length },
              { value: "bajo", label: "Stock bajo", count: inv.conteo.bajo },
              { value: "agotado", label: "Agotados", count: inv.conteo.agotado },
            ]}
          />
        </div>
        <div className="px-4 py-3">
          <SearchInput
            aria-label="Buscar en inventario"
            placeholder="Buscar por nombre o código"
            value={consulta}
            onChange={(e) => setConsulta(e.target.value)}
            className="w-80"
          />
        </div>
        {visibles.length === 0 ? (
          <p className="px-5 pt-4 pb-10 text-center text-body text-ink-muted">
            No hay productos en esta vista.
          </p>
        ) : (
          <Table aria-label="Inventario">
            <THead>
              <tr>
                <Th>Producto</Th>
                <Th numeric>Unidades</Th>
                <Th>Estado</Th>
                <Th numeric>Costo</Th>
                <Th numeric>Precio</Th>
                <Th numeric>Valor a costo</Th>
              </tr>
            </THead>
            <TBody>
              {visibles.map((f) => {
                const chip = CHIP[f.unidades <= 0 ? "agotado" : f.nivel];
                return (
                  <Tr key={f.productoId}>
                    <Td>
                      <span className="block text-ink-strong">{f.nombre}</span>
                      <span className="text-small text-ink-muted">
                        {f.codigo}
                        {variasCategorias && ` · ${ETIQUETA_CATEGORIA[f.categoria]}`}
                      </span>
                    </Td>
                    <Td numeric>
                      {f.unidades}
                      {f.detalle && (
                        <span className="block text-small text-ink-muted">{f.detalle}</span>
                      )}
                    </Td>
                    <Td>
                      <Chip tono={chip.tono}>{chip.texto}</Chip>
                    </Td>
                    <Td numeric className="text-ink-muted">
                      {f.costo === undefined ? "—" : formatQ(f.costo)}
                    </Td>
                    <Td numeric>{formatQ(f.precio)}</Td>
                    <Td numeric className="font-semibold">
                      {formatQ(f.valorCosto)}
                    </Td>
                  </Tr>
                );
              })}
            </TBody>
          </Table>
        )}
      </Card>

      <Card>
        <div className={cn("px-5 pt-4 pb-3", ENCABEZADO_SECCION)}>
          <h3 className="text-body font-semibold text-ink-strong">Mermas del mes</h3>
          <p className="text-small text-ink-muted">
            Lo que se dañó o venció; para registrar una, entra al producto
          </p>
        </div>
        {inv.mermas.lista.length === 0 ? (
          <p className="px-5 pt-3 pb-5 text-body text-ink-muted">Sin mermas este mes.</p>
        ) : (
          <ul
            aria-label="Mermas del mes"
            className="divide-y divide-gray-200 border-t border-gray-200"
          >
            {inv.mermas.lista.map((m, i) => (
              <li key={i} className="flex items-start justify-between gap-3 px-5 py-2">
                <span>
                  <span className="text-ink">
                    {m.cantidad} × {m.nombre}
                  </span>
                  <span className="block text-small text-ink-muted">
                    {formatFecha(m.fecha)} · {m.motivo ?? "Sin motivo"} · {m.registradoPor}
                  </span>
                </span>
                <span className="text-ink tabular">{formatQ(m.valor)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
