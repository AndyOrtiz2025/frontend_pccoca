"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  CheckCircle2,
  DoorOpen,
  LoaderCircle,
  Pencil,
  Plus,
  Save,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import {
  Button,
  buttonClasses,
  Confirmar,
  Field,
  Input,
  KpiCard,
  SegmentedControl,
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
import { delCatalogo, estadoCuadre, type OpcionTramite } from "@/lib/reglas/caja";
import { ListaCatalogo } from "@/components/tramites/NuevoTramitePaola";
import { centavos } from "@/lib/reglas/dinero";
import { cuadreSchema, tramitePaolaSchema } from "@/schemas/caja.schema";
import type { DiaCaja, EmpleadoCaja, SalidaCaja, TramiteDePaola } from "@/types/caja";

const soloDinero = (v: string) => v.replace(/[^0-9.]/g, "");

const CLASE_ESTADO = {
  exacto: "text-stock-ok-text",
  favor: "text-stock-ok-text",
  faltante: "text-stock-out",
} as const;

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

/**
 * Cuadre de caja del día (solo Paola). El sistema muestra lo que registró; Paola dice con cuánto
 * abrió, cuánto recaudó en caja y con cuánto abrirá mañana. Lo que sobra son ingresos fuera del
 * sistema (impresiones, copias, internet…).
 */
export function CuadreCaja({
  dia: d,
  hoy,
  catalogo,
}: Readonly<{ dia: DiaCaja; hoy: string; catalogo: OpcionTramite[] }>) {
  const router = useRouter();
  const s = d.sistema;
  const c = s.cantidades;
  const estado = d.cuadre ? estadoCuadre(d.cuadre.diferencia) : undefined;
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

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4 [&>*:last-child:nth-child(odd)]:col-span-2 xl:[&>*:last-child:nth-child(odd)]:col-span-1">
        <KpiCard
          label="Registrado en el sistema"
          value={formatQ(s.total)}
          detail={`${d.porEmpleado.length} empleado${d.porEmpleado.length === 1 ? "" : "s"}`}
          icon={<Wallet />}
        />
        <KpiCard
          label={d.cuadre ? "Abriste caja con" : "Abres caja con"}
          value={formatQ(d.cuadre?.fondo ?? d.fondoSugerido)}
          detail={d.cuadre ? "Lo que escribiste" : "Lo que dejaste para hoy"}
          icon={<DoorOpen />}
        />
        <KpiCard
          label="Salidas de caja"
          value={formatQ(d.totalSalidas)}
          detail="Adelantos de gastos"
          icon={<X />}
        />
        <KpiCard
          label="Cuadre"
          value={estado ? estado.titulo : "Sin cuadrar"}
          detail={estado ? estado.detalle : formatFecha(d.dia)}
          icon={<CheckCircle2 />}
          danger={estado?.tipo === "faltante"}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Seccion titulo="Lo que registró el sistema" detalle={formatFecha(d.dia)}>
          <div role="group" aria-label="Registrado en el sistema" className="pb-2">
            <Fila
              etiqueta={
                <ConCantidad
                  texto="Ventas de Librería y Varios"
                  n={c.ventasPaola}
                  palabra="venta"
                />
              }
              valor={formatQ(s.ventasPaola)}
            />
            <Fila
              etiqueta={
                <ConCantidad texto="Ventas de Tecnología" n={c.ventasOscar} palabra="venta" />
              }
              valor={formatQ(s.ventasOscar)}
            />
            <Fila
              etiqueta={
                <ConCantidad texto="Trámites entregados" n={c.tramites} palabra="trámite" />
              }
              valor={formatQ(s.tramites)}
            />
            <Fila
              etiqueta={
                <ConCantidad
                  texto="Servicios técnicos entregados"
                  n={c.servicios}
                  palabra="servicio"
                />
              }
              valor={formatQ(s.servicios)}
            />
            <Fila
              etiqueta={<ConCantidad texto="Abonos de Pendientes" n={c.abonos} palabra="abono" />}
              valor={formatQ(s.abonos)}
            />
            <Fila
              etiqueta={
                <ConCantidad
                  texto="Diferencias de devoluciones"
                  n={c.devoluciones}
                  palabra="cambio"
                />
              }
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
                <FilaTotal empleados={d.porEmpleado} />
              </TBody>
            </Table>
          )}
        </Seccion>
      </div>

      <TramitesDePaola dia={d} catalogo={catalogo} />
      <CerrarCaja key={d.dia} dia={d} />
    </div>
  );
}

/**
 * Trámites que Paola hizo por su cuenta y no registró en el momento: los anota al cerrar (qué fue,
 * cuánto y si pagaron en el local o por transferencia). Cuentan en la caja y en los reportes.
 */
function TramitesDePaola({
  dia: d,
  catalogo,
}: Readonly<{ dia: DiaCaja; catalogo: OpcionTramite[] }>) {
  const router = useRouter();
  const toast = useToast();
  const manejarError = useErrorApi();
  const [tramite, setTramite] = useState("");
  const [monto, setMonto] = useState("");
  const [medio, setMedio] = useState<"caja" | "transferencia">("caja");
  const [cliente, setCliente] = useState("");
  const [error, setError] = useState<string>();
  const [guardando, setGuardando] = useState(false);
  const [quitando, setQuitando] = useState<TramiteDePaola>();
  const total = d.dePaola.reduce((t, x) => t + x.monto, 0);

  function elegir(texto: string) {
    setTramite(texto);
    setError(undefined);
    const o = delCatalogo(catalogo, texto);
    if (o?.precio !== undefined && monto === "") setMonto(String(o.precio));
  }

  async function agregar(e: FormEvent) {
    e.preventDefault();
    const o = delCatalogo(catalogo, tramite);
    const r = tramitePaolaSchema.safeParse({
      cliente: { nombre: cliente },
      ...(o ? { tramiteId: o.id } : { nombre: tramite }),
      monto,
      modo: "entregado",
      medio,
      dia: d.dia,
    });
    if (!r.success) return setError(r.error.issues[0]?.message);
    setGuardando(true);
    try {
      await pedirApi("POST", "/api/tramites-de-paola", r.data);
      toast("Trámite anotado", "success");
      setTramite("");
      setMonto("");
      setCliente("");
      router.refresh();
    } catch (err) {
      if (err instanceof ErrorApi && [400, 404, 409].includes(err.status)) setError(err.message);
      else manejarError(err);
    } finally {
      setGuardando(false);
    }
  }

  async function quitar(x: TramiteDePaola) {
    try {
      await pedirApi("DELETE", `/api/tramites-de-paola/${encodeURIComponent(x.id)}`);
      toast("Trámite quitado", "success");
      setQuitando(undefined);
      router.refresh();
    } catch (err) {
      manejarError(err);
    }
  }

  return (
    <Seccion
      titulo="Trámites que hiciste por tu cuenta"
      detalle="Los que hiciste por tu cuenta y no registraste en el momento"
    >
      {d.dePaola.length === 0 ? (
        <Vacio>Ninguno anotado este día.</Vacio>
      ) : (
        <ul
          aria-label="Trámites que hiciste por tu cuenta"
          className="divide-y divide-gray-200 border-t border-gray-200"
        >
          {d.dePaola.map((x) => (
            <li key={x.id} className="flex min-h-10 items-center gap-3 px-5 py-1.5">
              <span className="min-w-0 flex-1 text-ink">
                {x.nombre}
                <span className="ml-2 text-small text-ink-muted">
                  {x.cliente !== "Sin nombre" && `${x.cliente} · `}
                  {x.medio === "caja" ? "Pagó en el local" : "Transferencia"}
                </span>
              </span>
              <span className="text-ink tabular">{formatQ(x.monto)}</span>
              <Button
                variant="icon"
                size="sm"
                aria-label={`Quitar ${x.nombre}`}
                title="Quitar"
                onClick={() => setQuitando(x)}
              >
                <Trash2 />
              </Button>
            </li>
          ))}
          <li className="flex items-center gap-3 bg-gray-100 px-5 py-2 font-semibold text-ink-strong">
            <span className="flex-1">Total</span>
            <span className="tabular">{formatQ(total)}</span>
            {/* Mismo ancho que el botón de quitar, para alinear los montos. */}
            <span aria-hidden className="w-7 shrink-0" />
          </li>
        </ul>
      )}
      <form
        onSubmit={agregar}
        noValidate
        aria-label="Anotar trámite"
        className="flex flex-col gap-3 border-t border-gray-200 px-5 pt-3 pb-5"
      >
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_120px]">
          <Field label="¿Qué trámite fue?" error={error}>
            {(id, desc) => (
              <>
                <Input
                  id={id}
                  aria-describedby={desc}
                  list="catalogo-caja"
                  maxLength={140}
                  placeholder="Ej. SAT · Declaración mensual"
                  value={tramite}
                  onChange={(e) => elegir(e.target.value)}
                />
                <ListaCatalogo id="catalogo-caja" opciones={catalogo} />
              </>
            )}
          </Field>
          <Field label="Costó (Q)">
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
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Cliente (opcional)" className="min-w-48 flex-1">
            {(id, desc) => (
              <Input
                id={id}
                aria-describedby={desc}
                maxLength={100}
                value={cliente}
                onChange={(e) => setCliente(e.target.value)}
              />
            )}
          </Field>
          <SegmentedControl
            ariaLabel="¿Cómo pagó?"
            value={medio}
            onChange={setMedio}
            options={[
              { value: "caja", label: "En el local" },
              { value: "transferencia", label: "Transferencia" },
            ]}
          />
          <Button type="submit" variant="outline" disabled={guardando}>
            {guardando ? <LoaderCircle className="animate-spin" /> : <Plus />}
            Anotar
          </Button>
        </div>
      </form>
      {quitando && (
        <Confirmar
          titulo="Quitar trámite"
          textoConfirmar="Quitar"
          peligro
          onCancelar={() => setQuitando(undefined)}
          onConfirmar={() => quitar(quitando)}
        >
          ¿Quitar {quitando.nombre} de {formatQ(quitando.monto)}? Deja de contar en la caja y en los
          reportes.
        </Confirmar>
      )}
    </Seccion>
  );
}

/** Etiqueta con cuántos hubo al lado, en gris (ej. "Trámites entregados · 3 trámites"). */
function ConCantidad({
  texto,
  n,
  palabra,
}: Readonly<{ texto: string; n: number; palabra: string }>) {
  return (
    <>
      {texto}
      <span className="ml-2 text-small text-ink-muted tabular">
        · {n} {n === 1 ? palabra : `${palabra}s`}
      </span>
    </>
  );
}

/**
 * De dónde sale lo recaudado: con lo que se abrió, lo de cada concepto del sistema, lo que entró
 * fuera del sistema (o lo que faltó), menos lo que salió y lo que entró por transferencia.
 */
function DeDondeSale({
  dia: d,
  abrio,
  diferencia,
  transferencias,
  recaudado,
}: Readonly<{
  dia: DiaCaja;
  abrio: number;
  diferencia: number;
  transferencias: number;
  recaudado: number;
}>) {
  const s = d.sistema;
  const filas: [string, number][] = [
    ["Apertura de caja", abrio],
    ["Ventas", centavos(s.ventasPaola + s.ventasOscar)],
    ["Trámites entregados", s.tramites],
    ["Servicios técnicos", s.servicios],
    ["Abonos y diferencias de devoluciones", centavos(s.abonos + s.devoluciones)],
  ];
  if (diferencia > 0) filas.push(["Ingresos fuera del sistema", diferencia]);
  if (diferencia < 0) filas.push(["− Faltante", -diferencia]);
  if (d.totalSalidas > 0) filas.push(["− Salidas de caja (adelantos)", d.totalSalidas]);
  if (transferencias > 0) filas.push(["− Pagos por transferencia", transferencias]);
  if (s.transferencias > 0)
    filas.push(["− Tus trámites pagados por transferencia", s.transferencias]);
  return (
    <div
      role="group"
      aria-label="De dónde sale lo recaudado"
      className="mt-3 border-t border-gray-200 pt-2 text-small"
    >
      <p className="mb-1 font-semibold text-ink-strong">De dónde sale lo recaudado</p>
      {filas.map(([etiqueta, monto]) => (
        <p key={etiqueta} className="flex justify-between py-0.5 text-ink">
          <span>{etiqueta}</span>
          <span className="tabular">{formatQ(monto)}</span>
        </p>
      ))}
      <p className="mt-1 flex justify-between border-t border-gray-200 pt-1 font-semibold text-ink-strong">
        <span>Recaudado en caja</span>
        <span className="tabular">{formatQ(recaudado)}</span>
      </p>
    </div>
  );
}

/** Suma de todos los empleados (igual al total registrado en el sistema). */
export function FilaTotal({ empleados }: Readonly<{ empleados: EmpleadoCaja[] }>) {
  const suma = (f: (e: EmpleadoCaja) => number) =>
    formatQ(centavos(empleados.reduce((t, e) => t + f(e), 0)));
  return (
    <Tr className="bg-gray-100 font-semibold">
      <Td>Total</Td>
      <Td numeric>{suma((e) => e.ventas)}</Td>
      <Td numeric>{suma((e) => e.tramites)}</Td>
      <Td numeric>{suma((e) => e.abonos)}</Td>
      <Td numeric>{suma((e) => e.total)}</Td>
    </Tr>
  );
}

/** El cierre: con cuánto abrió, cuánto recaudó, la diferencia y con cuánto abrirá mañana. */
function CerrarCaja({ dia: d }: Readonly<{ dia: DiaCaja }>) {
  const router = useRouter();
  const toast = useToast();
  const manejarError = useErrorApi();
  const c = d.cuadre;
  const [fondo, setFondo] = useState(String(c?.fondo ?? d.fondoSugerido));
  const [contado, setContado] = useState(c ? String(c.contado) : "");
  const [hubo, setHubo] = useState(!!c?.transferencias);
  const [transferencias, setTransferencias] = useState(
    c?.transferencias ? String(c.transferencias) : "",
  );
  const [manana, setManana] = useState(
    c?.aperturaManana === undefined ? "" : String(c.aperturaManana),
  );
  const [nota, setNota] = useState(c?.nota ?? "");
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [guardando, setGuardando] = useState(false);
  // Ya guardado: queda bloqueado hasta que toque "Editar cuadre".
  const [editando, setEditando] = useState(!c);

  function cancelar() {
    if (!c) return;
    setFondo(String(c.fondo));
    setContado(String(c.contado));
    setHubo(!!c.transferencias);
    setTransferencias(c.transferencias ? String(c.transferencias) : "");
    setManana(c.aperturaManana === undefined ? "" : String(c.aperturaManana));
    setNota(c.nota ?? "");
    setErrores({});
    setEditando(false);
  }

  const abrio = Number(fondo) || 0;
  const t = hubo ? Number(transferencias) || 0 : 0;
  const recaudado = contado === "" ? undefined : Number(contado) || 0;
  const movimiento = recaudado === undefined ? undefined : centavos(recaudado - abrio);
  // Lo que entró = lo que quedó de más en la caja + lo que salió para adelantos + transferencias.
  // Lo de los trámites de Paola pagados por transferencia tampoco está en la caja.
  const tSistema = d.sistema.transferencias;
  const entro =
    movimiento === undefined ? undefined : centavos(movimiento + d.totalSalidas + t + tSistema);
  const diferencia = entro === undefined ? undefined : centavos(entro - d.sistema.total);
  const estado = diferencia === undefined ? undefined : estadoCuadre(diferencia);
  const retirar =
    recaudado === undefined || manana === ""
      ? undefined
      : centavos(recaudado - (Number(manana) || 0));

  async function guardar(e: FormEvent) {
    e.preventDefault();
    const r = cuadreSchema.safeParse({
      fondo: fondo || 0,
      contado,
      transferencias: hubo ? transferencias || 0 : 0,
      aperturaManana: manana === "" ? undefined : manana,
      nota: nota || undefined,
    });
    if (!r.success) {
      setErrores(
        Object.fromEntries(r.error.issues.map((i) => [String(i.path[0] ?? "contado"), i.message])),
      );
      return;
    }
    setGuardando(true);
    try {
      await pedirApi("POST", `/api/caja/dias/${d.dia}/cuadre`, r.data);
      toast("Cuadre guardado", "success");
      setEditando(false);
      router.refresh();
    } catch (err) {
      if (err instanceof ErrorApi && (err.status === 400 || err.status === 409))
        setErrores({ contado: err.message });
      else manejarError(err);
    } finally {
      setGuardando(false);
    }
  }

  const campo = (
    etiqueta: string,
    nombre: string,
    valor: string,
    cambiar: (v: string) => void,
    ayuda?: string,
  ) => (
    <Field label={etiqueta} error={errores[nombre]} hint={ayuda}>
      {(id, desc) => (
        <Input
          id={id}
          aria-describedby={desc}
          inputMode="decimal"
          placeholder="0.00"
          disabled={!editando}
          value={valor}
          onChange={(e) => {
            cambiar(soloDinero(e.target.value));
            setErrores({});
          }}
        />
      )}
    </Field>
  );

  return (
    <form onSubmit={guardar} noValidate className="grid gap-4 lg:grid-cols-2">
      <Seccion
        titulo="Cerrar la caja"
        detalle={
          c
            ? `Lo cuadraste el ${formatFechaHora(c.fecha)}`
            : "Escribe con cuánto abriste y cuánto recaudaron"
        }
      >
        <div className="flex flex-col gap-4 px-5 pt-1 pb-5">
          <div className="grid gap-4 sm:grid-cols-2">
            {campo("¿Con cuánto abriste caja hoy? (Q)", "fondo", fondo, setFondo)}
            {campo("¿Cuánto recaudaron en caja hoy? (Q)", "contado", contado, setContado)}
          </div>
          <Switch
            label="¿Hubo pagos por transferencia hoy?"
            checked={hubo}
            onChange={setHubo}
            disabled={!editando}
          />
          {hubo &&
            campo(
              "Total que entró por transferencia (Q)",
              "transferencias",
              transferencias,
              setTransferencias,
            )}
          {campo(
            "¿Con cuánto abrirás caja mañana? (Q)",
            "aperturaManana",
            manana,
            setManana,
            "Mañana ya saldrá escrito",
          )}
          <Field label="Nota (opcional)" error={errores.nota}>
            {(id, desc) => (
              <Input
                id={id}
                aria-describedby={desc}
                maxLength={300}
                disabled={!editando}
                placeholder="Ej. faltó cambio de un billete de Q 100"
                value={nota}
                onChange={(e) => setNota(e.target.value)}
              />
            )}
          </Field>
          {editando ? (
            <div key="editando" className="flex justify-end gap-2">
              {c && (
                <Button type="button" variant="secondary" onClick={cancelar} disabled={guardando}>
                  Cancelar
                </Button>
              )}
              <Button type="submit" disabled={guardando}>
                {guardando ? <LoaderCircle className="animate-spin" /> : <Save />}
                Guardar cuadre
              </Button>
            </div>
          ) : (
            <div
              key="guardado"
              className="flex flex-wrap items-center justify-between gap-3 rounded-sm bg-stock-ok-bg px-3 py-2"
            >
              <span className="flex items-center gap-2 text-small font-medium text-stock-ok-text">
                <CheckCircle2 className="size-4" /> Cuadre guardado
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={(e) => {
                  // Que el clic no envíe el formulario cuando aparece "Guardar cuadre".
                  e.preventDefault();
                  setEditando(true);
                }}
              >
                <Pencil /> Editar cuadre
              </Button>
            </div>
          )}
        </div>
      </Seccion>

      <Seccion titulo="Movimiento del día" detalle="El sistema hace la cuenta">
        <div role="group" aria-label="Movimiento del día" className="pb-2">
          <Fila
            etiqueta="Recaudado en caja"
            valor={recaudado === undefined ? "—" : formatQ(recaudado)}
          />
          <Fila etiqueta="− Con lo que abriste" valor={formatQ(abrio)} />
          <Fila
            fuerte
            etiqueta="Movimiento del día"
            valor={movimiento === undefined ? "—" : formatQ(movimiento)}
          />
          {conClave(d.salidas).map((x) => (
            <Fila
              key={x.clave}
              etiqueta={`+ ${x.concepto}`}
              nota="Salió de la caja"
              valor={formatQ(x.monto)}
            />
          ))}
          {t > 0 && (
            <Fila
              etiqueta="+ Pagos por transferencia"
              nota="No entraron a la caja"
              valor={formatQ(t)}
            />
          )}
          {tSistema > 0 && (
            <Fila
              etiqueta="+ Tus trámites pagados por transferencia"
              nota="No entraron a la caja"
              valor={formatQ(tSistema)}
            />
          )}
          {(d.salidas.length > 0 || t > 0 || tSistema > 0) && (
            <Fila
              fuerte
              etiqueta="Total que entró en el día"
              valor={entro === undefined ? "—" : formatQ(entro)}
            />
          )}
          <Fila etiqueta="− Registrado en el sistema" valor={formatQ(d.sistema.total)} />
        </div>
        <div className="mx-5 mb-4 rounded-sm border border-gray-200 px-4 py-3">
          {estado ? (
            <output className={`block text-body font-semibold ${CLASE_ESTADO[estado.tipo]}`}>
              {estado.titulo}
              <span className="block text-small font-normal text-ink-muted">{estado.detalle}</span>
            </output>
          ) : (
            <p className="text-small text-ink-muted">
              Escribe cuánto recaudaron para ver la diferencia.
            </p>
          )}
          {recaudado !== undefined && diferencia !== undefined && (
            <DeDondeSale
              dia={d}
              abrio={abrio}
              diferencia={diferencia}
              transferencias={t}
              recaudado={recaudado}
            />
          )}
          {retirar !== undefined && retirar >= 0 && (
            <p className="mt-2 flex justify-between border-t border-gray-200 pt-2 text-body">
              <span>Puedes retirar</span>
              <span className="font-semibold tabular">{formatQ(retirar)}</span>
            </p>
          )}
        </div>
      </Seccion>
    </form>
  );
}
