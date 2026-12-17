"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CalendarCheck, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { buttonClasses, KpiCard, Select, Table, TBody, Td, Th, THead, Tr } from "@/components/ui";
import { FilaTotal } from "@/components/caja/CuadreCaja";
import { Fila, Seccion, Vacio } from "@/components/reportes/Seccion";
import { formatFecha } from "@/lib/fechas";
import { formatQ } from "@/lib/format";
import { nombreMes } from "@/lib/reglas/reportes";
import type { MesCaja } from "@/types/caja";

/** Resumen del mes de los cuadres de caja: qué días cuadraron, totales y por empleado. */
export function ResumenMesCaja({ mes: m, meses }: Readonly<{ mes: MesCaja; meses: string[] }>) {
  const router = useRouter();
  const t = m.totales;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <label htmlFor="mes-caja" className="text-small font-medium text-ink">
            Mes
          </label>
          <Select
            id="mes-caja"
            value={m.mes}
            onChange={(e) => router.push(`/paola/caja/mes?mes=${e.target.value}`)}
            className="w-48"
          >
            {meses.map((x) => (
              <option key={x} value={x}>
                {nombreMes(x)}
              </option>
            ))}
          </Select>
        </div>
        <Link href="/paola/caja" className={buttonClasses("outline")}>
          <CalendarCheck /> Cuadre de hoy
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4 [&>*:last-child:nth-child(odd)]:col-span-2 xl:[&>*:last-child:nth-child(odd)]:col-span-1">
        <KpiCard
          label="Total del mes"
          value={formatQ(t.total)}
          detail="Sistema + fuera del sistema − faltantes − salidas"
          icon={<Wallet />}
        />
        <KpiCard
          label="Ingresos fuera del sistema"
          value={formatQ(t.fueraDelSistema)}
          detail="Impresiones, copias, internet…"
          icon={<TrendingUp />}
        />
        <KpiCard
          label="Faltantes"
          value={formatQ(t.faltantes)}
          detail="Días que faltó dinero"
          icon={<TrendingDown />}
          danger={t.faltantes > 0}
        />
        <KpiCard
          label="Días sin cuadrar"
          value={String(m.diasSinCuadre)}
          detail={`${m.dias.length} día${m.dias.length === 1 ? "" : "s"} con movimientos`}
          icon={<AlertTriangle />}
          danger={m.diasSinCuadre > 0}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Seccion titulo="Días del mes" detalle="Toca un día para ver su cuadre">
          {m.dias.length === 0 ? (
            <Vacio>Sin movimientos este mes.</Vacio>
          ) : (
            <Table aria-label="Días del mes">
              <THead>
                <tr>
                  <Th>Día</Th>
                  <Th numeric>Sistema</Th>
                  <Th numeric>Entró en el día</Th>
                  <Th numeric>Cuadre</Th>
                </tr>
              </THead>
              <TBody>
                {m.dias.map((x) => (
                  <Tr key={x.dia}>
                    <Td>
                      <Link
                        href={`/paola/caja?dia=${x.dia}`}
                        className="font-medium text-ink underline-offset-2 hover:underline"
                      >
                        {formatFecha(x.dia)}
                      </Link>
                    </Td>
                    <Td numeric>{formatQ(x.sistema)}</Td>
                    <Td numeric>{x.entro === undefined ? "—" : formatQ(x.entro)}</Td>
                    <Td numeric>
                      <EstadoDia cuadrado={x.cuadrado} diferencia={x.diferencia} />
                    </Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          )}
        </Seccion>

        <Seccion titulo="De dónde vino el dinero" detalle={nombreMes(m.mes)}>
          <div role="group" aria-label="Totales del mes" className="pb-2">
            <Fila etiqueta="Ventas de Librería y Varios" valor={formatQ(t.ventasPaola)} />
            <Fila etiqueta="Ventas de Tecnología" valor={formatQ(t.ventasOscar)} />
            <Fila etiqueta="Trámites entregados" valor={formatQ(t.tramites)} />
            <Fila etiqueta="Servicios técnicos" valor={formatQ(t.servicios)} />
            <Fila etiqueta="Abonos de Pendientes" valor={formatQ(t.abonos)} />
            <Fila etiqueta="Diferencias de devoluciones" valor={formatQ(t.devoluciones)} />
            <Fila
              etiqueta="Ingresos fuera del sistema"
              nota="Impresiones, copias, internet…"
              valor={formatQ(t.fueraDelSistema)}
            />
            <Fila etiqueta="Faltantes" valor={`− ${formatQ(t.faltantes)}`} />
            <Fila
              etiqueta="Salidas de caja"
              nota="Adelantos de gastos"
              valor={`− ${formatQ(t.salidas)}`}
            />
            <Fila fuerte etiqueta="Total" valor={formatQ(t.total)} />
          </div>
        </Seccion>

        <Seccion titulo="Por empleado" detalle="Lo que registró cada uno en el mes">
          {m.porEmpleado.length === 0 ? (
            <Vacio>Sin movimientos este mes.</Vacio>
          ) : (
            <Table aria-label="Por empleado del mes">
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
                {m.porEmpleado.map((e) => (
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
                <FilaTotal empleados={m.porEmpleado} />
              </TBody>
            </Table>
          )}
        </Seccion>
      </div>
    </div>
  );
}

function EstadoDia({
  cuadrado,
  diferencia = 0,
}: Readonly<{ cuadrado: boolean; diferencia?: number }>) {
  if (!cuadrado) return <span className="text-ink-muted">Sin cuadrar</span>;
  if (diferencia === 0) return <span className="text-stock-ok-text">Exacto</span>;
  if (diferencia > 0) return <span className="text-stock-ok-text">+ {formatQ(diferencia)}</span>;
  return <span className="text-stock-out">− {formatQ(-diferencia)}</span>;
}
