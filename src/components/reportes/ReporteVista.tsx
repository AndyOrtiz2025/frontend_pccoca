"use client";

import { cn } from "@/lib/cn";
import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Banknote,
  Download,
  LoaderCircle,
  Pencil,
  Plus,
  Receipt,
  Save,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import {
  Button,
  Card,
  Checkbox,
  Confirmar,
  Field,
  Input,
  KpiCard,
  Modal,
  Select,
  Table,
  TBody,
  Td,
  Th,
  THead,
  Tr,
  useToast,
  ENCABEZADO_SECCION,
} from "@/components/ui";
import { useErrorApi } from "@/hooks/useErrorApi";
import { descargarArchivo } from "@/lib/compartir";
import { formatFecha } from "@/lib/fechas";
import { formatQ } from "@/lib/format";
import { ErrorApi, pedirApi } from "@/lib/http";
import { nombreMes } from "@/lib/reglas/reportes";
import { gastoSchema } from "@/schemas/reporte.schema";
import type { GastoItem, ReporteMensual } from "@/types/reporte";

function Seccion({
  titulo,
  detalle,
  accion,
  children,
}: {
  titulo: string;
  detalle?: string;
  accion?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card className="min-w-0">
      <div
        className={cn(
          "flex flex-wrap items-start justify-between gap-3 px-5 pt-4 pb-3",
          ENCABEZADO_SECCION,
        )}
      >
        <div>
          <h3 className="text-body font-semibold text-ink-strong">{titulo}</h3>
          {detalle && <p className="text-small text-ink-muted">{detalle}</p>}
        </div>
        {accion}
      </div>
      {children}
    </Card>
  );
}

function Fila({
  etiqueta,
  valor,
  fuerte,
  nota,
}: {
  etiqueta: ReactNode;
  valor: string;
  fuerte?: boolean;
  nota?: string;
}) {
  return (
    <div
      className={
        fuerte
          ? "flex items-baseline justify-between gap-3 border-t border-gray-200 px-5 py-2.5 font-semibold text-ink-strong"
          : "flex items-baseline justify-between gap-3 px-5 py-2 text-ink"
      }
    >
      <span>
        {etiqueta}
        {nota && <span className="block text-small font-normal text-ink-muted">{nota}</span>}
      </span>
      <span className="tabular">{valor}</span>
    </div>
  );
}

const Vacio = ({ children }: { children: ReactNode }) => (
  <p className="px-5 pt-3 pb-5 text-body text-ink-muted">{children}</p>
);

/** Pantalla 23: reporte del mes (Paola u Oscar, cada quien el suyo). Informativo, sin presión. */
export function ReporteVista({
  reporte: r,
  meses,
  base,
}: {
  reporte: ReporteMensual;
  meses: string[];
  base: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const manejarError = useErrorApi();
  const [gasto, setGasto] = useState<GastoItem | "nuevo" | null>(null);
  const [quitar, setQuitar] = useState<GastoItem | null>(null);
  const [generando, setGenerando] = useState(false);
  const [verTodosSinMov, setVerTodosSinMov] = useState(false);

  async function descargar() {
    setGenerando(true);
    try {
      const { crearPdfReporte } = await import("@/lib/reporte-pdf");
      descargarArchivo(await crearPdfReporte(r), `reporte-${r.dueno}-${r.mes}.pdf`);
    } catch {
      toast("No se pudo generar el PDF", "danger");
    } finally {
      setGenerando(false);
    }
  }

  async function confirmarQuitar() {
    if (!quitar) return;
    try {
      await pedirApi(
        "DELETE",
        `/api/gastos/${encodeURIComponent(quitar.id)}?mes=${encodeURIComponent(r.mes)}`,
      );
      toast(`${quitar.nombre} quitado`, "success");
      setQuitar(null);
      router.refresh();
    } catch (e) {
      manejarError(e);
    }
  }

  const sinMov = verTodosSinMov ? r.sinMovimiento : r.sinMovimiento.slice(0, 8);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <label htmlFor="mes-reporte" className="text-small font-medium text-ink">
            Mes
          </label>
          <Select
            id="mes-reporte"
            value={r.mes}
            onChange={(e) => router.push(`${base}?mes=${e.target.value}`)}
            className="w-48"
          >
            {meses.map((m) => (
              <option key={m} value={m}>
                {nombreMes(m)}
              </option>
            ))}
          </Select>
        </div>
        <Button variant="outline" onClick={descargar} disabled={generando}>
          {generando ? <LoaderCircle className="animate-spin" /> : <Download />}
          Descargar PDF del mes
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Ingresos del mes"
          value={formatQ(r.ingresos)}
          detail={`Mes anterior: ${formatQ(r.anterior.ingresos)}`}
          icon={<Banknote />}
        />
        <KpiCard
          label="Ganancia de productos"
          value={formatQ(r.gananciaProductos)}
          detail={`Vendido ${formatQ(r.ventasProductos)} − costo ${formatQ(r.costoVendido)}`}
          icon={<TrendingUp />}
        />
        <KpiCard
          label="Gastos del mes"
          value={formatQ(r.gastos.total)}
          detail={`Incluye ${formatQ(r.gastos.insumos)} de insumos`}
          icon={<Wallet />}
        />
        <KpiCard
          label="Ganancia neta"
          value={formatQ(r.gananciaNeta)}
          detail={`Mes anterior: ${formatQ(r.anterior.gananciaNeta)}`}
          icon={<Receipt />}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Seccion titulo="Ventas y ganancia" detalle="Lo que entró este mes por cada línea">
          <div aria-label="Ventas por línea" role="group" className="pb-2">
            {r.lineas.map((l) => (
              <Fila key={l.linea} etiqueta={l.linea} valor={formatQ(l.monto)} />
            ))}
            <Fila
              etiqueta={r.servicios.etiqueta}
              nota={`${r.servicios.cantidad} entregado${r.servicios.cantidad === 1 ? "" : "s"}`}
              valor={formatQ(r.servicios.monto)}
            />
            <Fila fuerte etiqueta="Total de ingresos" valor={formatQ(r.ingresos)} />
            <Fila etiqueta="Costo de lo vendido" valor={`− ${formatQ(r.costoVendido)}`} />
            <Fila etiqueta="Gastos del mes" valor={`− ${formatQ(r.gastos.total)}`} />
            <Fila fuerte etiqueta="Ganancia neta" valor={formatQ(r.gananciaNeta)} />
          </div>
          {r.lineasSinCosto > 0 && (
            <p className="mx-5 mb-4 flex items-start gap-2 rounded-sm bg-stock-low-bg px-3 py-2 text-small text-stock-low-text">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              {r.lineasSinCosto} venta{r.lineasSinCosto === 1 ? "" : "s"} de productos sin costo
              configurado: su ganancia se cuenta completa. Agrega el costo en Productos.
            </p>
          )}
        </Seccion>

        <Seccion
          titulo="Gastos del mes"
          detalle="Los fijos se copian del mes anterior; cámbialos si variaron"
          accion={
            <Button size="sm" variant="outline" onClick={() => setGasto("nuevo")}>
              <Plus /> Agregar gasto
            </Button>
          }
        >
          <ul aria-label="Gastos" className="divide-y divide-gray-200 border-t border-gray-200">
            {r.gastos.items.map((g) => (
              <li key={g.id} className="flex items-center gap-3 px-5 py-2">
                <span className="min-w-0 flex-1 text-ink">
                  {g.nombre}
                  {!g.fijo && <span className="ml-2 text-small text-ink-muted">Imprevisto</span>}
                </span>
                <span className="text-ink tabular">{formatQ(g.monto)}</span>
                <Button
                  variant="icon"
                  size="sm"
                  aria-label={`Editar ${g.nombre}`}
                  onClick={() => setGasto(g)}
                >
                  <Pencil />
                </Button>
                <Button
                  variant="icon"
                  size="sm"
                  aria-label={`Quitar ${g.nombre}`}
                  onClick={() => setQuitar(g)}
                >
                  <X />
                </Button>
              </li>
            ))}
            <li className="flex items-center gap-3 px-5 py-2">
              <span className="min-w-0 flex-1 text-ink">
                Insumos de uso interno
                <span className="ml-2 text-small text-ink-muted">Automático</span>
              </span>
              <span className="text-ink tabular">{formatQ(r.gastos.insumos)}</span>
              <span className="w-[66px]" />
            </li>
          </ul>
          <Fila fuerte etiqueta="Total de gastos" valor={formatQ(r.gastos.total)} />
        </Seccion>

        <Seccion titulo="Más vendidos" detalle="Top 5 por cantidad">
          {r.top.length === 0 ? (
            <Vacio>Sin ventas este mes.</Vacio>
          ) : (
            <Table aria-label="Más vendidos">
              <THead>
                <tr>
                  <Th>Producto</Th>
                  <Th numeric>Cantidad</Th>
                  <Th numeric>Vendido</Th>
                </tr>
              </THead>
              <TBody>
                {r.top.map((t, i) => (
                  <Tr key={t.productoId}>
                    <Td>
                      <span className="mr-2 text-ink-muted tabular">{i + 1}.</span>
                      {t.nombre}
                    </Td>
                    <Td numeric>{t.cantidad}</Td>
                    <Td numeric>{formatQ(t.monto)}</Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          )}
        </Seccion>

        <Seccion
          titulo="Ventas por empleado"
          detalle="Ventas de mostrador del mes (solo tus productos)"
        >
          {r.porEmpleado.length === 0 ? (
            <Vacio>Sin ventas este mes.</Vacio>
          ) : (
            <>
              <Table aria-label="Ventas por empleado">
                <THead>
                  <tr>
                    <Th>Empleado</Th>
                    <Th numeric>Ventas</Th>
                    <Th numeric>Vendido</Th>
                  </tr>
                </THead>
                <TBody>
                  {r.porEmpleado.map((e) => (
                    <Tr key={e.nombre}>
                      <Td>{e.nombre}</Td>
                      <Td numeric>{e.ventas}</Td>
                      <Td numeric>{formatQ(e.total)}</Td>
                    </Tr>
                  ))}
                </TBody>
              </Table>
              {r.dias.mejor && (
                <Fila
                  etiqueta={`Mejor día: ${formatFecha(r.dias.mejor.dia)}`}
                  valor={formatQ(r.dias.mejor.total)}
                  nota={`${r.dias.mejor.ventas} venta${r.dias.mejor.ventas === 1 ? "" : "s"}`}
                />
              )}
              {r.dias.flojo && r.dias.flojo.dia !== r.dias.mejor?.dia && (
                <Fila
                  etiqueta={`Día más flojo: ${formatFecha(r.dias.flojo.dia)}`}
                  valor={formatQ(r.dias.flojo.total)}
                  nota={`${r.dias.flojo.ventas} venta${r.dias.flojo.ventas === 1 ? "" : "s"}`}
                />
              )}
            </>
          )}
        </Seccion>

        <Seccion
          titulo="Sin movimiento"
          detalle="No se vendieron ni se fiaron este mes: revísalos antes de volver a comprar"
        >
          {r.sinMovimiento.length === 0 ? (
            <Vacio>Todos los productos se movieron este mes.</Vacio>
          ) : (
            <>
              <ul
                aria-label="Productos sin movimiento"
                className="flex flex-wrap gap-2 px-5 pt-3 pb-3"
              >
                {sinMov.map((p) => (
                  <li
                    key={p.productoId}
                    className="rounded-full border border-gray-200 px-3 py-1 text-small text-ink"
                  >
                    {p.nombre}
                  </li>
                ))}
              </ul>
              {r.sinMovimiento.length > 8 && (
                <button
                  type="button"
                  onClick={() => setVerTodosSinMov((v) => !v)}
                  className="mx-5 mb-4 text-small font-semibold text-navy-900 underline"
                >
                  {verTodosSinMov ? "Ver menos" : `Ver los ${r.sinMovimiento.length}`}
                </button>
              )}
            </>
          )}
        </Seccion>

        <Seccion
          titulo="Mermas"
          detalle={`${r.mermas.unidades} unidades · ${formatQ(r.mermas.valor)} perdido (a precio de venta)`}
        >
          {r.mermas.lista.length === 0 ? (
            <Vacio>Sin mermas este mes.</Vacio>
          ) : (
            <ListaDetalle
              etiqueta="Mermas"
              items={r.mermas.lista.map((m) => ({
                titulo: `${m.cantidad} × ${m.nombre}${m.presentacion === "paquete" ? " (paquete)" : ""}`,
                detalle: `${formatFecha(m.fecha)} · ${m.motivo ?? "Sin motivo"} · ${m.registradoPor}`,
                valor: m.valor,
              }))}
            />
          )}
        </Seccion>

        <Seccion
          titulo="Vales de descuento"
          detalle={`${r.descuentos.cantidad} vale${r.descuentos.cantidad === 1 ? "" : "s"} · ${formatQ(r.descuentos.total)} descontado (ya restado de las ventas)`}
        >
          {r.descuentos.lista.length === 0 ? (
            <Vacio>Sin descuentos este mes.</Vacio>
          ) : (
            <>
              <div className="pb-2">
                <Fila
                  etiqueta="Autorizados por Paola"
                  valor={formatQ(r.descuentos.porAutorizo.Paola)}
                />
                <Fila
                  etiqueta="Autorizados por Oscar"
                  valor={formatQ(r.descuentos.porAutorizo.Oscar)}
                />
              </div>
              <ListaDetalle
                etiqueta="Vales de descuento"
                items={r.descuentos.lista.map((x) => ({
                  titulo: `Autorizó ${x.autorizo} · ${x.motivo}`,
                  detalle: `${formatFecha(x.fecha)} · Atendió ${x.atendio}`,
                  valor: x.monto,
                }))}
              />
            </>
          )}
        </Seccion>

        <Seccion titulo="Devoluciones y reclamos">
          <div className="pb-2">
            <Fila
              etiqueta="Devoluciones"
              nota={
                r.devoluciones.fueraDePlazo
                  ? `${r.devoluciones.fueraDePlazo} con autorización fuera de plazo`
                  : undefined
              }
              valor={String(r.devoluciones.cantidad)}
            />
            <Fila etiqueta="Valor devuelto" valor={formatQ(r.devoluciones.valorDevuelto)} />
            <Fila etiqueta="Productos defectuosos" valor={String(r.devoluciones.defectuosos)} />
            <Fila
              etiqueta="Diferencia que pagaron los clientes"
              nota="Cuando se llevaron algo de más valor"
              valor={formatQ(r.devoluciones.diferenciaPagada)}
            />
            <Fila
              fuerte
              etiqueta="Reclamos pendientes"
              valor={`${r.reclamos.pendientes} · ${formatQ(r.reclamos.valorPendiente)}`}
            />
            <Fila etiqueta="Repuestos por el proveedor" valor={String(r.reclamos.repuestos)} />
            <Fila etiqueta="Reembolsado" valor={formatQ(r.reclamos.reembolsado)} />
            <Fila etiqueta="Dado por perdido" valor={formatQ(r.reclamos.perdida)} />
          </div>
        </Seccion>

        <Seccion
          titulo="Compras a proveedores"
          detalle={`${r.compras.cantidad} compra${r.compras.cantidad === 1 ? "" : "s"} este mes`}
        >
          {r.compras.porProveedor.length === 0 ? (
            <Vacio>Sin compras este mes.</Vacio>
          ) : (
            <div className="pb-2">
              {r.compras.porProveedor.map((p) => (
                <Fila key={p.nombre} etiqueta={p.nombre} valor={formatQ(p.total)} />
              ))}
              <Fila fuerte etiqueta="Total comprado" valor={formatQ(r.compras.total)} />
            </div>
          )}
        </Seccion>
      </div>

      {gasto && (
        <ModalGasto
          mes={r.mes}
          gasto={gasto === "nuevo" ? null : gasto}
          onClose={() => setGasto(null)}
        />
      )}
      {quitar && (
        <Confirmar
          titulo="¿Quitar gasto?"
          textoConfirmar="Quitar"
          peligro
          onConfirmar={confirmarQuitar}
          onCancelar={() => setQuitar(null)}
        >
          Se quitará <strong>{quitar.nombre}</strong> de los gastos de {nombreMes(r.mes)}.
        </Confirmar>
      )}
    </div>
  );
}

function ModalGasto({
  mes,
  gasto,
  onClose,
}: {
  mes: string;
  gasto: GastoItem | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const manejarError = useErrorApi();
  const [nombre, setNombre] = useState(gasto?.nombre ?? "");
  const [monto, setMonto] = useState(gasto ? String(gasto.monto) : "");
  const [fijo, setFijo] = useState(gasto?.fijo ?? false);
  const [errores, setErrores] = useState<Partial<Record<"nombre" | "monto" | "general", string>>>(
    {},
  );
  const [guardando, setGuardando] = useState(false);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    const datos = { mes, nombre, monto, fijo };
    const r = gastoSchema.safeParse(datos);
    if (!r.success) {
      const c = r.error.flatten().fieldErrors;
      return setErrores({ nombre: c.nombre?.[0], monto: c.monto?.[0] });
    }
    setGuardando(true);
    try {
      if (gasto) await pedirApi("PATCH", `/api/gastos/${encodeURIComponent(gasto.id)}`, r.data);
      else await pedirApi("POST", "/api/gastos", r.data);
      toast(gasto ? "Gasto actualizado" : `${r.data.nombre} agregado`, "success");
      onClose();
      router.refresh();
    } catch (err) {
      if (err instanceof ErrorApi && (err.status === 400 || err.status === 409))
        setErrores({ general: err.message });
      else manejarError(err);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={gasto ? "Editar gasto" : "Agregar gasto"}
      subtitle={nombreMes(mes)}
      size="sm"
      footer={
        <>
          {errores.general && (
            <p role="alert" className="mr-auto text-small text-stock-out">
              {errores.general}
            </p>
          )}
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="form-gasto" disabled={guardando}>
            {guardando ? <LoaderCircle className="animate-spin" /> : <Save />}
            Guardar
          </Button>
        </>
      }
    >
      <form id="form-gasto" onSubmit={guardar} noValidate className="flex flex-col gap-4">
        <Field label="¿Qué gasto es?" error={errores.nombre}>
          {(id, d) => (
            <Input
              id={id}
              aria-describedby={d}
              autoFocus
              maxLength={60}
              placeholder="Ej. Reparación de la puerta"
              value={nombre}
              onChange={(e) => {
                setNombre(e.target.value);
                setErrores({});
              }}
            />
          )}
        </Field>
        <Field label="Monto (Q)" error={errores.monto}>
          {(id, d) => (
            <Input
              id={id}
              aria-describedby={d}
              inputMode="decimal"
              placeholder="0.00"
              value={monto}
              onChange={(e) => {
                setMonto(e.target.value.replace(/[^0-9.]/g, ""));
                setErrores({});
              }}
            />
          )}
        </Field>
        <Checkbox
          label="Se repite cada mes (se copia al mes siguiente)"
          checked={fijo}
          onChange={() => setFijo((f) => !f)}
        />
      </form>
    </Modal>
  );
}

/** Lista de movimientos del mes (mermas, vales): qué fue, cuándo y por quién, y cuánto. */
function ListaDetalle({
  etiqueta,
  items,
}: {
  etiqueta: string;
  items: { titulo: string; detalle: string; valor: number }[];
}) {
  return (
    <ul aria-label={etiqueta} className="divide-y divide-gray-200 border-t border-gray-200">
      {items.map((m, i) => (
        <li key={i} className="flex items-start justify-between gap-3 px-5 py-2">
          <span>
            <span className="text-ink">{m.titulo}</span>
            <span className="block text-small text-ink-muted">{m.detalle}</span>
          </span>
          <span className="text-ink tabular">{formatQ(m.valor)}</span>
        </li>
      ))}
    </ul>
  );
}
