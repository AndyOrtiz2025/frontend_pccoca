"use client";

import { nombreNivel } from "@/lib/stock";
import { cn } from "@/lib/cn";
import Link from "next/link";
import { KpiDevolucionesHoy } from "./KpiDevolucionesHoy";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import {
  AlarmClock,
  AlertTriangle,
  BarChart3,
  Banknote,
  ChevronRight,
  ClipboardList,
  Clock,
  FileText,
  Inbox,
  MessageSquare,
  Phone,
  ShoppingCart,
  Truck,
  Wrench,
} from "lucide-react";
import {
  buttonClasses,
  Card,
  Chip,
  KpiCard,
  Select,
  ENCABEZADO_SECCION,
  Table,
  TBody,
  Td,
  Th,
  THead,
  Tr,
} from "@/components/ui";
import { formatFecha, formatHora } from "@/lib/fechas";
import { formatQ } from "@/lib/format";
import type { DashboardAdmin as Datos } from "@/types/dashboard";

const TONO = {
  critico: "bg-stock-out-bg text-stock-out-text",
  bajo: "bg-stock-low-bg text-stock-low-text",
  ok: "bg-stock-ok-bg text-stock-ok-text",
} as const;

function Acceso({
  href,
  titulo,
  detalle,
  icono,
}: {
  href: string;
  titulo: string;
  detalle: string;
  icono: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-3 rounded-md border border-gray-200 bg-white p-3 hover:border-navy-300"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-sm bg-gray-100 text-navy-900 [&_svg]:size-4">
        {icono}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-ink-strong">{titulo}</span>
        <span className="block text-small text-ink-muted">{detalle}</span>
      </span>
      <ChevronRight className="size-4 text-ink-muted group-hover:text-navy-900" />
    </Link>
  );
}

/** Pantallas 14 (Paola) y 26 (Oscar): lo del día de un vistazo. */
export function DashboardAdmin({
  datos: d,
  nombre,
  saludo,
  fecha,
  dias,
}: {
  datos: Datos;
  nombre: string;
  saludo: string;
  fecha: string;
  /** Días para el selector del resumen (hoy primero). */
  dias: string[];
}) {
  const router = useRouter();
  const base = `/${d.dueno}`;
  const esPaola = d.dueno === "paola";
  const r = d.resumen;
  const hoy = dias[0];

  const accesos = esPaola
    ? [
        {
          href: `${base}/tramites/en-proceso`,
          titulo: "Trámites en proceso",
          detalle: "Estados y cobros",
          icono: <ClipboardList />,
        },
        {
          href: `${base}/pedidos`,
          titulo: "Pedidos",
          detalle: "Lo que hay que comprar",
          icono: <ShoppingCart />,
        },
        {
          href: `${base}/pendientes`,
          titulo: "Pendientes",
          detalle: "Fiados de los clientes",
          icono: <Clock />,
        },
        {
          href: `${base}/reportes`,
          titulo: "Reportes mensuales",
          detalle: "Ganancia y gastos",
          icono: <BarChart3 />,
        },
      ]
    : [
        {
          href: `${base}/servicios/en-proceso`,
          titulo: "Servicios en proceso",
          detalle: "Estados y cobros",
          icono: <Wrench />,
        },
        {
          href: `${base}/servicios/entradas`,
          titulo: "Entradas",
          detalle: "Equipos recibidos",
          icono: <Inbox />,
        },
        {
          href: `${base}/tecnologia/inventario`,
          titulo: "Inventario",
          detalle: "Stock de tecnología",
          icono: <ShoppingCart />,
        },
        {
          href: `${base}/reportes`,
          titulo: "Reportes mensuales",
          detalle: "Ganancia y gastos",
          icono: <BarChart3 />,
        },
      ];

  const hayAvisos =
    d.stockBajo.length > 0 ||
    d.proveedoresHoy.length > 0 ||
    d.reclamosPendientes > 0 ||
    d.recordatorios.length > 0;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="text-h1 font-semibold text-ink-strong">
          {saludo}, {nombre}
        </h2>
        <p className="text-body text-ink-muted first-letter:uppercase">{fecha}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5 [&>*:last-child:nth-child(odd)]:col-span-2 xl:[&>*:last-child:nth-child(odd)]:col-span-1">
        <KpiCard
          label="Ventas de hoy"
          value={formatQ(d.hoy.total)}
          detail={`${d.hoy.ventas} venta${d.hoy.ventas === 1 ? "" : "s"} · ayer ${formatQ(d.ayer.total)}`}
          icon={<Banknote />}
        />
        <Link href={`${base}/${esPaola ? "tramites" : "servicios"}/en-proceso`} className="block">
          <KpiCard
            label={esPaola ? "Trámites en proceso" : "Servicios en proceso"}
            value={String(d.enProceso.total)}
            detail={`${d.enProceso.listos} listo${d.enProceso.listos === 1 ? "" : "s"} para entregar`}
            icon={esPaola ? <FileText /> : <Wrench />}
            className="h-full hover:border-navy-300"
          />
        </Link>
        <Link href={`${base}/${esPaola ? "tramites" : "servicios"}/entradas`} className="block">
          <KpiCard
            label="Entradas sin leer"
            value={String(d.entradasSinLeer)}
            detail={d.entradasSinLeer ? "Del mostrador, por revisar" : "Todo revisado"}
            icon={<Inbox />}
            className="h-full hover:border-navy-300"
          />
        </Link>
        <Link href={`${base}/comentarios`} className="block">
          <KpiCard
            label="Comentarios por atender"
            value={String(d.comentariosPorAtender)}
            detail={d.comentariosPorAtender ? "De los empleados" : "Nada pendiente"}
            icon={<MessageSquare />}
            className="h-full hover:border-navy-300"
          />
        </Link>
        <KpiDevolucionesHoy href={`${base}/devoluciones`} datos={d.devolucionesHoy} />
      </div>

      <section aria-label="Para revisar" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Acceso
          href={esPaola ? `${base}/pedidos` : `${base}/tecnologia/pedidos`}
          titulo={`Pedidos por recibir: ${d.pedidosPorRecibir}`}
          detalle={d.pedidosPorRecibir ? "Todavía no llegan completos" : "Todo recibido"}
          icono={<Truck />}
        />
        <Acceso
          href={`${base}/${esPaola ? "tramites" : "servicios"}/en-proceso`}
          titulo={`Atrasados: ${d.atrasados}`}
          detalle={
            d.atrasados
              ? `${esPaola ? "Trámites" : "Servicios"} con más de 7 días sin estar listos`
              : "Nada lleva más de 7 días"
          }
          icono={<AlarmClock />}
        />
        {d.porCobrar && (
          <Acceso
            href={`${base}/pendientes`}
            titulo={`Por cobrar: ${formatQ(d.porCobrar.total)}`}
            detalle={`${d.porCobrar.cuentas} cliente${d.porCobrar.cuentas === 1 ? "" : "s"} con saldo en Pendientes`}
            icono={<Clock />}
          />
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <TopProductos productos={d.topProductos} />
        <VentasSemana dias={d.ventasSemana} />
        <SinMovimiento datos={d.sinMovimiento} href={`${base}/reportes`} />
      </div>

      {hayAvisos && (
        <div className="grid gap-4 lg:grid-cols-3">
          {d.stockBajo.length > 0 && (
            <Card className="lg:col-span-2">
              <div
                className={cn(
                  "flex items-center justify-between gap-3 px-5 pt-4 pb-3",
                  ENCABEZADO_SECCION,
                )}
              >
                <div>
                  <h3 className="flex items-center gap-2 text-body font-semibold text-ink-strong">
                    <AlertTriangle className="size-4 text-stock-low-text" /> Stock bajo
                  </h3>
                  <p className="text-small text-ink-muted">
                    {d.stockBajo.length} producto{d.stockBajo.length === 1 ? "" : "s"} en el mínimo
                    o agotado
                    {d.stockBajo.length === 1 ? "" : "s"}
                  </p>
                </div>
                <Link
                  href={esPaola ? `${base}/pedidos` : `${base}/tecnologia/proveedores`}
                  className={buttonClasses("outline", "sm")}
                >
                  <ShoppingCart /> {esPaola ? "Ir a Pedidos" : "Registrar compra"}
                </Link>
              </div>
              <ul
                aria-label="Stock bajo"
                className="divide-y divide-gray-200 border-t border-gray-200"
              >
                {d.stockBajo.slice(0, 6).map((p) => (
                  <li key={p.productoId} className="flex items-center gap-3 px-5 py-2">
                    <span className="min-w-0 flex-1 text-ink">
                      {p.nombre} <span className="text-small text-ink-muted">{p.codigo}</span>
                      {p.bodega && (
                        <span
                          className={cn(
                            "block text-small font-semibold",
                            p.bodega.cajas > 0 ? "text-navy-700" : "text-stock-out-text",
                          )}
                        >
                          {p.bodega.cajas > 0
                            ? `Abre ${p.bodega.nombre}: quedan ${p.bodega.cajas} en bodega`
                            : `No hay ${p.bodega.nombre} en bodega: pide al proveedor`}
                        </span>
                      )}
                    </span>
                    <span className="text-small text-ink-muted tabular">
                      {p.unidades} {p.unidades === 1 ? "unidad" : "unidades"}
                    </span>
                    <Chip tono={TONO[p.nivel]}>{nombreNivel(p.nivel, p.unidades)}</Chip>
                  </li>
                ))}
              </ul>
              {d.stockBajo.length > 6 && (
                <p className="px-5 py-2.5 text-small text-ink-muted">
                  y {d.stockBajo.length - 6} más
                </p>
              )}
            </Card>
          )}
          <div className="flex flex-col gap-4">
            {d.recordatorios.length > 0 && (
              <Card className="border-gold-500/50 px-5 py-4">
                <h3 className="flex items-center gap-2 text-body font-semibold text-ink-strong">
                  <AlarmClock className="size-4 text-gold-600" /> Recordatorios para hoy
                </h3>
                <ul aria-label="Recordatorios para hoy" className="mt-2 flex flex-col gap-1.5">
                  {d.recordatorios.slice(0, 5).map((r) => (
                    <li key={r.id} className="text-body text-ink">
                      {r.titulo}
                      <span className="block text-small text-ink-muted">
                        Desde el {formatFecha(r.proxima)}
                      </span>
                    </li>
                  ))}
                </ul>
                <Link
                  href={`${base}/recordatorios`}
                  className="mt-3 inline-flex items-center gap-1 text-small font-semibold text-navy-900 hover:underline"
                >
                  Ver recordatorios <ChevronRight className="size-3.5" />
                </Link>
              </Card>
            )}
            {d.proveedoresHoy.length > 0 && (
              <Card className="px-5 py-4">
                <h3 className="flex items-center gap-2 text-body font-semibold text-ink-strong">
                  <Truck className="size-4 text-navy-900" /> Pasan hoy
                </h3>
                <ul className="mt-2 flex flex-col gap-1.5">
                  {d.proveedoresHoy.map((p) => (
                    <li key={p.id} className="text-body text-ink">
                      {p.nombre}
                      {p.telefono && (
                        <a
                          href={`tel:${p.telefono.replace(/\D/g, "")}`}
                          className="ml-2 inline-flex items-center gap-1 text-small text-navy-900 hover:underline"
                        >
                          <Phone className="size-3" /> {p.telefono}
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </Card>
            )}
            {d.reclamosPendientes > 0 && (
              <Link
                href={`${base}/${esPaola ? "proveedores" : "tecnologia/proveedores"}`}
                className="flex items-center gap-3 rounded-md border border-gray-200 bg-white px-5 py-4 hover:border-navy-300"
              >
                <AlertTriangle className="size-4 text-stock-low-text" />
                <span className="flex-1 text-body text-ink">
                  {d.reclamosPendientes} reclamo{d.reclamosPendientes === 1 ? "" : "s"} pendiente
                  {d.reclamosPendientes === 1 ? "" : "s"} con proveedores
                </span>
                <ChevronRight className="size-4 text-ink-muted" />
              </Link>
            )}
          </div>
        </div>
      )}

      <Card>
        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-3 px-5 pt-4 pb-3",
            ENCABEZADO_SECCION,
          )}
        >
          <div>
            <h3 className="text-body font-semibold text-ink-strong">
              {r.dia === hoy ? "Resumen de hoy" : `Resumen del ${formatFecha(r.dia)}`}
            </h3>
            <p className="text-small text-ink-muted">Para revisarlo cuando quieras</p>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="dia-resumen" className="text-small font-medium text-ink">
              Día
            </label>
            <Select
              id="dia-resumen"
              value={r.dia}
              onChange={(e) =>
                router.push(e.target.value === hoy ? base : `${base}?dia=${e.target.value}`, {
                  scroll: false,
                })
              }
              className="w-40"
            >
              {dias.map((x, i) => (
                <option key={x} value={x}>
                  {i === 0 ? "Hoy" : i === 1 ? "Ayer" : formatFecha(x)}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <div className="grid gap-px border-t border-gray-200 bg-gray-200 sm:grid-cols-2 lg:grid-cols-5">
          {[
            ["Vendido", formatQ(r.total)],
            ["Ventas", String(r.ventas)],
            ["Productos vendidos", String(r.unidades)],
            ["Consumos internos / mermas", `${r.consumos.length} / ${r.mermas.length}`],
            ["Entradas recibidas", String(r.entradas)],
          ].map(([k, v]) => (
            <div key={k} className="bg-white px-5 py-3">
              <p className="text-small text-ink-muted">{k}</p>
              <p className="text-h2 font-semibold text-ink-strong tabular">{v}</p>
            </div>
          ))}
        </div>
        <div className="grid gap-6 border-t border-gray-200 px-5 py-4 lg:grid-cols-3">
          <div>
            <h4 className="mb-2 text-small font-semibold text-ink-muted uppercase">Por empleado</h4>
            {r.porEmpleado.length === 0 ? (
              <p className="text-body text-ink-muted">Sin ventas.</p>
            ) : (
              <ul aria-label="Ventas por empleado" className="flex flex-col gap-1.5">
                {r.porEmpleado.map((e) => (
                  <li key={e.nombre} className="flex justify-between gap-3 text-body">
                    <span className="text-ink">
                      {e.nombre}{" "}
                      <span className="text-small text-ink-muted">
                        · {e.ventas} venta{e.ventas === 1 ? "" : "s"}
                      </span>
                    </span>
                    <span className="font-semibold text-ink-strong tabular">
                      {formatQ(e.total)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h4 className="mb-2 text-small font-semibold text-ink-muted uppercase">
              Lo más vendido
            </h4>
            {r.productos.length === 0 ? (
              <p className="text-body text-ink-muted">Sin ventas.</p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {r.productos.map((p) => (
                  <li key={p.nombre} className="flex justify-between gap-3 text-body">
                    <span className="text-ink">
                      {p.cantidad} × {p.nombre}
                    </span>
                    <span className="text-ink tabular">{formatQ(p.total)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h4 className="mb-2 text-small font-semibold text-ink-muted uppercase">
              Consumos internos y mermas
            </h4>
            {r.consumos.length + r.mermas.length === 0 ? (
              <p className="text-body text-ink-muted">Ninguno.</p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {[
                  ...r.consumos.map((m) => ({ ...m, tipo: "Consumo" })),
                  ...r.mermas.map((m) => ({ ...m, tipo: "Merma" })),
                ].map((m, i) => (
                  <li key={i} className="text-body text-ink">
                    {m.cantidad} × {m.nombre}{" "}
                    <span className="text-small text-ink-muted">
                      · {m.tipo}
                      {m.motivo ? ` (${m.motivo})` : ""} · {m.registradoPor}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <Entregados lista={r.entregados} esPaola={esPaola} />
      </Card>

      <div>
        <h3 className="mb-2 text-body font-semibold text-ink-strong">Accesos rápidos</h3>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {accesos.map((x) => (
            <Acceso key={x.href} {...x} />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Lo que se entregó ese día: trámites (Paola) o servicios técnicos (Oscar), con lo cobrado. */
function Entregados({
  lista,
  esPaola,
}: Readonly<{ lista: Datos["resumen"]["entregados"]; esPaola: boolean }>) {
  const que = esPaola ? "trámite" : "servicio";
  const total = lista.reduce((t, x) => t + x.cobrado, 0);
  return (
    <div className="border-t border-gray-200 px-5 py-4">
      <h4 className="mb-2 text-small font-semibold text-ink-muted uppercase">
        Entregados · {lista.length} {lista.length === 1 ? que : `${que}s`}
      </h4>
      {lista.length === 0 ? (
        <p className="text-body text-ink-muted">Ningún {que} entregado este día.</p>
      ) : (
        <Table aria-label={esPaola ? "Trámites entregados" : "Servicios entregados"}>
          <THead>
            <tr>
              <Th>Cliente</Th>
              <Th>{esPaola ? "Trámite" : "Equipo"}</Th>
              <Th>Entregó</Th>
              <Th numeric>Cobrado</Th>
            </tr>
          </THead>
          <TBody>
            {lista.map((x) => (
              <Tr key={x.id}>
                <Td>{x.cliente}</Td>
                <Td>{x.nombre}</Td>
                <Td>
                  {x.entregadoPor}{" "}
                  <span className="text-small text-ink-muted">· {formatHora(x.fecha)}</span>
                </Td>
                <Td numeric>
                  {formatQ(x.cobrado)}
                  {x.fiado ? (
                    <span className="block text-small text-stock-low-text">
                      + {formatQ(x.fiado)} en Pendientes
                    </span>
                  ) : null}
                </Td>
              </Tr>
            ))}
            <Tr className="bg-gray-100 font-semibold">
              <Td>Total</Td>
              <Td />
              <Td />
              <Td numeric>{formatQ(total)}</Td>
            </Tr>
          </TBody>
        </Table>
      )}
    </div>
  );
}

function Encabezado({ titulo, detalle }: Readonly<{ titulo: string; detalle: string }>) {
  return (
    <div className={cn("px-5 pt-4 pb-3", ENCABEZADO_SECCION)}>
      <h3 className="text-body font-semibold text-ink-strong">{titulo}</h3>
      <p className="text-small text-ink-muted">{detalle}</p>
    </div>
  );
}

/** Barra horizontal: el ancho es la parte del máximo (mínimo 4% para que se vea). */
function Barra({ valor, max }: Readonly<{ valor: number; max: number }>) {
  const ancho = valor > 0 ? Math.max(4, (valor / Math.max(max, 1)) * 100) : 0;
  return (
    <span className="block h-2.5 rounded-full bg-gray-100">
      <span className="block h-full rounded-full bg-gold-500" style={{ width: `${ancho}%` }} />
    </span>
  );
}

/** Top 10 de lo más vendido desde que se usa el sistema (unidades y cuánto dejó). */
function TopProductos({ productos }: Readonly<{ productos: Datos["topProductos"] }>) {
  const max = Math.max(1, ...productos.map((p) => p.cantidad));
  return (
    <Card>
      <Encabezado titulo="Productos más vendidos" detalle="Top 10 desde que se usa el sistema" />
      {productos.length === 0 ? (
        <p className="px-5 py-6 text-small text-ink-muted">Todavía no hay ventas.</p>
      ) : (
        <ol aria-label="Productos más vendidos" className="flex flex-col gap-2.5 px-5 py-4">
          {productos.map((p, i) => (
            <li key={p.nombre} className="flex flex-col gap-1">
              <span className="flex items-baseline justify-between gap-2 text-small">
                <span className="min-w-0 truncate text-ink" title={p.nombre}>
                  <span className="mr-1.5 text-ink-muted tabular">{i + 1}.</span>
                  {p.nombre}
                </span>
                <span className="whitespace-nowrap text-ink-muted tabular">
                  {p.cantidad} u. · {formatQ(p.total)}
                </span>
              </span>
              <Barra valor={p.cantidad} max={max} />
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

const DIA_CORTO = new Intl.DateTimeFormat("es-GT", {
  weekday: "short",
  day: "numeric",
  timeZone: "UTC",
});

/** Ventas (de sus productos) de los últimos 7 días, en barras. */
function VentasSemana({ dias }: Readonly<{ dias: Datos["ventasSemana"] }>) {
  const max = Math.max(1, ...dias.map((d) => d.total));
  const total = dias.reduce((t, d) => t + d.total, 0);
  return (
    <Card>
      <Encabezado titulo="Ventas de los últimos 7 días" detalle={`Total ${formatQ(total)}`} />
      <ul aria-label="Ventas de los últimos 7 días" className="flex flex-col gap-2.5 px-5 py-4">
        {dias.map((d) => (
          <li
            key={d.dia}
            className="grid grid-cols-[4.5rem_1fr_auto] items-center gap-3 text-small"
          >
            <span className="text-ink-muted capitalize">
              {DIA_CORTO.format(new Date(`${d.dia}T12:00:00Z`))}
            </span>
            <Barra valor={d.total} max={max} />
            <span className="w-20 text-right text-ink tabular">{formatQ(d.total)}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Productos activos que llevan 30 días sin venderse. */
function SinMovimiento({ datos, href }: Readonly<{ datos: Datos["sinMovimiento"]; href: string }>) {
  return (
    <Card>
      <Encabezado
        titulo="Sin movimiento en 30 días"
        detalle={
          datos.total === 0
            ? "Todo se vendió en los últimos 30 días"
            : `${datos.total} producto${datos.total === 1 ? "" : "s"} sin venderse`
        }
      />
      {datos.total === 0 ? (
        <p className="px-5 py-6 text-small text-ink-muted">
          Nada quieto: todos tus productos se movieron.
        </p>
      ) : (
        <ul aria-label="Sin movimiento en 30 días" className="divide-y divide-gray-200">
          {datos.productos.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-2 text-small">
              <span className="min-w-0 truncate text-ink" title={p.nombre}>
                {p.nombre} <span className="text-ink-muted">{p.codigo}</span>
              </span>
              <span className="whitespace-nowrap text-ink-muted tabular">{p.stock} en stock</span>
            </li>
          ))}
          {datos.total > datos.productos.length && (
            <li className="px-5 py-2 text-small">
              <Link href={href} className="font-medium text-ink underline-offset-2 hover:underline">
                Y {datos.total - datos.productos.length} más…
              </Link>
            </li>
          )}
        </ul>
      )}
    </Card>
  );
}
