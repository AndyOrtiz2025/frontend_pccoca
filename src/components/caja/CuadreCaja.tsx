"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  LoaderCircle,
  Plus,
  Save,
  Wallet,
  X,
} from "lucide-react";
import {
  Button,
  buttonClasses,
  Field,
  Input,
  KpiCard,
  Switch,
  Table,
  TBody,
  Td,
  Th,
  THead,
  Tr,
  useToast,
} from "@/components/ui";
import { Fila, Seccion, Vacio } from "@/components/reportes/Seccion";
import { useErrorApi } from "@/hooks/useErrorApi";
import { formatFecha, formatFechaHora } from "@/lib/fechas";
import { formatQ } from "@/lib/format";
import { ErrorApi, pedirApi } from "@/lib/http";
import { esperadoEnCaja } from "@/lib/reglas/caja";
import { centavos } from "@/lib/reglas/dinero";
import { cuadreSchema, externoSchema } from "@/schemas/caja.schema";
import type { DiaCaja, SalidaCaja } from "@/types/caja";

const CONCEPTOS = ["Impresiones", "Copias", "Escaneos", "Internet", "Trámites del mostrador"];

/** Clave estable para salidas iguales del mismo día (no traen id). */
function conClave(salidas: SalidaCaja[]) {
  const vistas = new Map<string, number>();
  return salidas.map((x) => {
    const base = `${x.concepto}|${x.registradoPor}|${x.monto}`;
    const n = (vistas.get(base) ?? 0) + 1;
    vistas.set(base, n);
    return { ...x, clave: `${base}|${n}` };
  });
}

const soloDinero = (v: string) => v.replace(/[^0-9.]/g, "");

/** Texto de la diferencia: cuadra, sobra o falta. */
function estado(diferencia: number) {
  if (diferencia === 0) return { texto: "Cuadra", clase: "text-stock-ok-text" };
  if (diferencia > 0)
    return { texto: `Sobran ${formatQ(diferencia)}`, clase: "text-stock-low-text" };
  return { texto: `Faltan ${formatQ(-diferencia)}`, clase: "text-stock-out" };
}

/**
 * Cuadre de caja del día (solo Paola). El sistema muestra lo que registró; Paola cuenta el
 * efectivo, anota lo que entró por fuera (impresiones, copias…) y si hubo transferencias.
 */
export function CuadreCaja({ dia: d, hoy }: { dia: DiaCaja; hoy: string }) {
  const router = useRouter();
  const s = d.sistema;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <label htmlFor="dia-caja" className="text-small font-medium text-ink">
            Día
          </label>
          <Input
            id="dia-caja"
            type="date"
            max={hoy}
            value={d.dia}
            onChange={(e) => e.target.value && router.push(`/paola/caja?dia=${e.target.value}`)}
            className="w-44"
          />
        </div>
        <Link
          href={`/paola/caja/mes?mes=${d.dia.slice(0, 7)}`}
          className={buttonClasses("outline")}
        >
          <CalendarDays /> Resumen del mes
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Registrado en el sistema"
          value={formatQ(s.total)}
          detail={`${d.porEmpleado.length} empleado${d.porEmpleado.length === 1 ? "" : "s"}`}
          icon={<Wallet />}
        />
        <KpiCard
          label="Movimientos externos"
          value={formatQ(d.totalExternos)}
          detail={`${d.externos.length} anotado${d.externos.length === 1 ? "" : "s"}`}
          icon={<Plus />}
        />
        <KpiCard
          label="Salidas de caja"
          value={formatQ(d.totalSalidas)}
          detail="Adelantos de gastos"
          icon={<X />}
        />
        <KpiCard
          label="Cuadre"
          value={d.cuadre ? estado(d.cuadre.diferencia).texto : "Sin cuadrar"}
          detail={d.cuadre ? `Por ${d.cuadre.por}` : formatFecha(d.dia)}
          icon={<CheckCircle2 />}
          danger={!!d.cuadre && d.cuadre.diferencia < 0}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Seccion titulo="Lo que registró el sistema" detalle={formatFecha(d.dia)}>
          <div role="group" aria-label="Registrado en el sistema" className="pb-2">
            <Fila
              etiqueta="Ventas de Librería y Varios"
              nota="Paola"
              valor={formatQ(s.ventasPaola)}
            />
            <Fila etiqueta="Ventas de Tecnología" nota="Oscar" valor={formatQ(s.ventasOscar)} />
            <Fila
              etiqueta="Trámites"
              nota="Lo que dejaron al recibir y lo cobrado al entregar"
              valor={formatQ(s.tramites)}
            />
            <Fila etiqueta="Servicios técnicos entregados" valor={formatQ(s.servicios)} />
            <Fila etiqueta="Abonos de Pendientes" valor={formatQ(s.abonos)} />
            <Fila
              etiqueta="Diferencias de devoluciones"
              nota="Lo que pagaron de más al cambiar"
              valor={formatQ(s.devoluciones)}
            />
            <Fila fuerte etiqueta="Total registrado" valor={formatQ(s.total)} />
          </div>
        </Seccion>

        <Seccion titulo="Por empleado" detalle="Cuánto movió cada uno">
          {d.porEmpleado.length === 0 ? (
            <Vacio>Sin movimientos registrados este día.</Vacio>
          ) : (
            <Table aria-label="Por empleado">
              <THead>
                <tr>
                  <Th>Empleado</Th>
                  <Th numeric>Ventas</Th>
                  <Th numeric>Trámites</Th>
                  <Th numeric>Abonos</Th>
                  <Th numeric>Total</Th>
                </tr>
              </THead>
              <TBody>
                {d.porEmpleado.map((e) => (
                  <Tr key={e.nombre}>
                    <Td>{e.nombre}</Td>
                    <Td numeric>{formatQ(e.ventas)}</Td>
                    <Td numeric>{formatQ(e.tramites)}</Td>
                    <Td numeric>{formatQ(e.abonos)}</Td>
                    <Td numeric className="font-semibold">
                      {formatQ(e.total)}
                    </Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          )}
        </Seccion>

        <ContarCaja dia={d} />
        <Externos dia={d} />
      </div>
    </div>
  );
}

/** Contar el efectivo y guardar el cuadre. */
function ContarCaja({ dia: d }: { dia: DiaCaja }) {
  const router = useRouter();
  const toast = useToast();
  const manejarError = useErrorApi();
  const [fondo, setFondo] = useState(String(d.cuadre?.fondo ?? d.fondoSugerido));
  const [contado, setContado] = useState(d.cuadre ? String(d.cuadre.contado) : "");
  const [hubo, setHubo] = useState(!!d.cuadre?.transferencias);
  const [transferencias, setTransferencias] = useState(
    d.cuadre?.transferencias ? String(d.cuadre.transferencias) : "",
  );
  const [nota, setNota] = useState(d.cuadre?.nota ?? "");
  const [error, setError] = useState<string>();
  const [guardando, setGuardando] = useState(false);

  const t = hubo ? Number(transferencias) || 0 : 0;
  const esperado = esperadoEnCaja(Number(fondo) || 0, d, t);
  const diferencia = contado === "" ? undefined : centavos(Number(contado) - esperado);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    const r = cuadreSchema.safeParse({
      fondo: fondo || 0,
      contado,
      transferencias: hubo ? transferencias || 0 : 0,
      nota: nota || undefined,
    });
    if (!r.success) return setError(r.error.issues[0]?.message);
    setGuardando(true);
    try {
      await pedirApi("POST", `/api/caja/dias/${d.dia}/cuadre`, r.data);
      toast("Cuadre guardado", "success");
      router.refresh();
    } catch (err) {
      if (err instanceof ErrorApi && (err.status === 400 || err.status === 409))
        setError(err.message);
      else manejarError(err);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Seccion
      titulo="Contar la caja"
      detalle={
        d.cuadre
          ? `Cuadrado por ${d.cuadre.por} el ${formatFechaHora(d.cuadre.fecha)}: puedes corregirlo`
          : "Cuenta el efectivo al cerrar"
      }
    >
      <form onSubmit={guardar} noValidate className="flex flex-col gap-4 px-5 pt-1 pb-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Sencillo del fondo (Q)">
            {(id, desc) => (
              <Input
                id={id}
                aria-describedby={desc}
                inputMode="decimal"
                value={fondo}
                onChange={(e) => setFondo(soloDinero(e.target.value))}
              />
            )}
          </Field>
          <Field label="Efectivo contado (Q)" error={error}>
            {(id, desc) => (
              <Input
                id={id}
                aria-describedby={desc}
                inputMode="decimal"
                placeholder="0.00"
                value={contado}
                onChange={(e) => {
                  setContado(soloDinero(e.target.value));
                  setError(undefined);
                }}
              />
            )}
          </Field>
        </div>
        <Switch label="¿Hubo pagos por transferencia hoy?" checked={hubo} onChange={setHubo} />
        {hubo && (
          <Field label="Total que entró por transferencia (Q)">
            {(id, desc) => (
              <Input
                id={id}
                aria-describedby={desc}
                inputMode="decimal"
                placeholder="0.00"
                value={transferencias}
                onChange={(e) => setTransferencias(soloDinero(e.target.value))}
              />
            )}
          </Field>
        )}
        <Field label="Nota (opcional)">
          {(id, desc) => (
            <Input
              id={id}
              aria-describedby={desc}
              maxLength={300}
              value={nota}
              onChange={(e) => setNota(e.target.value)}
            />
          )}
        </Field>
        <div className="rounded-sm border border-gray-200 px-4 py-3 text-body">
          <p className="flex justify-between">
            <span>Debería haber en efectivo</span>
            <span className="font-semibold tabular">{formatQ(esperado)}</span>
          </p>
          {diferencia !== undefined && (
            <output className={`mt-1 block font-semibold ${estado(diferencia).clase}`}>
              {estado(diferencia).texto}
              {diferencia > 0 && ": anota abajo lo que entró por fuera (impresiones, copias…)"}
            </output>
          )}
        </div>
        {d.cuadre && d.cuadre.diferencia !== 0 && (
          <p className="flex items-start gap-2 rounded-sm bg-stock-low-bg px-3 py-2 text-small text-stock-low-text">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            Quedó guardado con {estado(d.cuadre.diferencia).texto.toLowerCase()}.
          </p>
        )}
        <div className="flex justify-end">
          <Button type="submit" disabled={guardando}>
            {guardando ? <LoaderCircle className="animate-spin" /> : <Save />}
            Guardar cuadre
          </Button>
        </div>
      </form>
    </Seccion>
  );
}

/** Lo que entró por fuera del sistema (es del negocio) y lo que salió para adelantos. */
function Externos({ dia: d }: { dia: DiaCaja }) {
  const router = useRouter();
  const toast = useToast();
  const manejarError = useErrorApi();
  const [concepto, setConcepto] = useState("");
  const [monto, setMonto] = useState("");
  const [error, setError] = useState<string>();
  const [guardando, setGuardando] = useState(false);

  async function agregar(e: FormEvent) {
    e.preventDefault();
    const r = externoSchema.safeParse({ concepto, monto });
    if (!r.success) return setError(r.error.issues[0]?.message);
    setGuardando(true);
    try {
      await pedirApi("POST", `/api/caja/dias/${d.dia}/externos`, r.data);
      toast(`${r.data.concepto} anotado`, "success");
      setConcepto("");
      setMonto("");
      router.refresh();
    } catch (err) {
      if (err instanceof ErrorApi && (err.status === 400 || err.status === 409))
        setError(err.message);
      else manejarError(err);
    } finally {
      setGuardando(false);
    }
  }

  async function quitar(id: string) {
    try {
      await pedirApi("DELETE", `/api/caja/dias/${d.dia}/externos/${encodeURIComponent(id)}`);
      toast("Movimiento quitado", "success");
      router.refresh();
    } catch (err) {
      manejarError(err);
    }
  }

  return (
    <Seccion
      titulo="Movimientos externos"
      detalle="Lo que entró y no se registró en el momento (es del negocio)"
    >
      <ul
        aria-label="Movimientos externos"
        className="divide-y divide-gray-200 border-t border-gray-200"
      >
        {d.externos.map((x) => (
          <li key={x.id} className="flex items-center gap-3 px-5 py-2">
            <span className="min-w-0 flex-1 text-ink">
              {x.concepto}
              <span className="ml-2 text-small text-ink-muted">{x.registradoPor}</span>
            </span>
            <span className="text-ink tabular">{formatQ(x.monto)}</span>
            <Button
              variant="icon"
              size="sm"
              aria-label={`Quitar ${x.concepto}`}
              onClick={() => quitar(x.id)}
            >
              <X />
            </Button>
          </li>
        ))}
        {conClave(d.salidas).map((x) => (
          <li key={x.clave} className="flex items-center gap-3 px-5 py-2">
            <span className="min-w-0 flex-1 text-ink">
              {x.concepto}
              <span className="ml-2 text-small text-ink-muted">Salió de la caja</span>
            </span>
            <span className="text-stock-out tabular">− {formatQ(x.monto)}</span>
            <span className="w-8" />
          </li>
        ))}
      </ul>
      {d.externos.length === 0 && d.salidas.length === 0 && <Vacio>Nada anotado este día.</Vacio>}
      <form
        onSubmit={agregar}
        noValidate
        className="flex flex-col gap-3 border-t border-gray-200 px-5 pt-3 pb-5"
      >
        <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
          <Field label="¿De qué fue?" error={error}>
            {(id, desc) => (
              <>
                <Input
                  id={id}
                  aria-describedby={desc}
                  list="conceptos-caja"
                  maxLength={80}
                  placeholder="Ej. Impresiones"
                  value={concepto}
                  onChange={(e) => {
                    setConcepto(e.target.value);
                    setError(undefined);
                  }}
                />
                <datalist id="conceptos-caja">
                  {CONCEPTOS.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </>
            )}
          </Field>
          <Field label="Monto (Q)">
            {(id, desc) => (
              <Input
                id={id}
                aria-describedby={desc}
                inputMode="decimal"
                placeholder="0.00"
                value={monto}
                onChange={(e) => {
                  setMonto(soloDinero(e.target.value));
                  setError(undefined);
                }}
              />
            )}
          </Field>
        </div>
        <div className="flex justify-end">
          <Button type="submit" variant="outline" disabled={guardando}>
            {guardando ? <LoaderCircle className="animate-spin" /> : <Plus />}
            Anotar movimiento
          </Button>
        </div>
      </form>
    </Seccion>
  );
}
