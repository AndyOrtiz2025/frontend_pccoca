import { formatFecha } from "@/lib/fechas";
import { formatQ } from "@/lib/format";
import { NEGOCIO } from "./comprobante";
import { nombreMes } from "./reglas/reportes";
import type { ReporteMensual } from "@/types/reporte";

const NAVY: [number, number, number] = [20, 33, 61];
const GRIS: [number, number, number] = [100, 108, 122];
const DORADO: [number, number, number] = [252, 163, 17];

/**
 * "Comprobante del movimiento del mes" (sección 15.5): el reporte en una hoja carta, como respaldo.
 * jsPDF se carga solo al pedirlo.
 */
export async function crearPdfReporte(r: ReporteMensual): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "letter" });
  const ancho = doc.internal.pageSize.getWidth();
  const alto = doc.internal.pageSize.getHeight();
  const M = 18;
  const der = ancho - M;
  let y = 20;
  const quien = r.dueno === "paola" ? "Paola" : "Oscar";
  doc.setProperties({ title: `Reporte ${nombreMes(r.mes)} · ${quien} · PC Coca` });

  const espacio = (n: number) => {
    if (y + n > alto - 16) {
      doc.addPage();
      y = 20;
    }
  };
  const titulo = (t: string) => {
    espacio(14);
    y += 4;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...NAVY);
    doc.text(t, M, y);
    y += 2;
    doc.setDrawColor(...DORADO);
    doc.setLineWidth(0.5);
    doc.line(M, y, M + 20, y);
    y += 5;
  };
  const fila = (etiqueta: string, valor: string, fuerte = false) => {
    espacio(6);
    doc.setFont("helvetica", fuerte ? "bold" : "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(...(fuerte ? NAVY : ([40, 40, 40] as [number, number, number])));
    const lineas = doc.splitTextToSize(etiqueta, der - M - 40) as string[];
    doc.text(lineas, M, y);
    doc.text(valor, der, y, { align: "right" });
    y += 5 * lineas.length;
  };
  const nota = (t: string) => {
    espacio(6);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...GRIS);
    const lineas = doc.splitTextToSize(t, der - M) as string[];
    doc.text(lineas, M, y);
    y += 4.5 * lineas.length;
  };

  // Encabezado
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(...NAVY);
  doc.text(NEGOCIO.nombre, M, y);
  doc.setFontSize(12);
  doc.text(`Reporte de ${nombreMes(r.mes)}`, der, y, { align: "right" });
  y += 6;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...GRIS);
  doc.text(NEGOCIO.lugar, M, y);
  doc.text(
    `${quien} · ${r.dueno === "paola" ? "Librería, Productos Varios y Trámites" : "Tecnología y Servicios técnicos"}`,
    der,
    y,
    { align: "right" },
  );
  y += 4;

  titulo("Ventas y ganancia");
  for (const l of r.lineas) fila(l.linea, formatQ(l.monto));
  fila(`${r.servicios.etiqueta} (${r.servicios.cantidad} entregados)`, formatQ(r.servicios.monto));
  fila("Total de ingresos", formatQ(r.ingresos), true);
  fila("Costo de lo vendido", `- ${formatQ(r.costoVendido)}`);
  fila("Gastos del mes", `- ${formatQ(r.gastos.total)}`);
  fila("Ganancia neta", formatQ(r.gananciaNeta), true);
  nota(
    `Mes anterior: ingresos ${formatQ(r.anterior.ingresos)} · ganancia neta ${formatQ(r.anterior.gananciaNeta)}`,
  );
  if (r.lineasSinCosto > 0)
    nota(
      `${r.lineasSinCosto} ventas de productos sin costo configurado (ganancia contada completa).`,
    );

  titulo("Gastos del mes");
  for (const g of r.gastos.items)
    fila(g.fijo ? g.nombre : `${g.nombre} (imprevisto)`, formatQ(g.monto));
  fila("Insumos de uso interno (automático)", formatQ(r.gastos.insumos));
  fila("Total de gastos", formatQ(r.gastos.total), true);

  titulo("Más vendidos");
  if (r.top.length === 0) nota("Sin ventas este mes.");
  r.top.forEach((t, i) => fila(`${i + 1}. ${t.nombre} (${t.cantidad})`, formatQ(t.monto)));

  titulo("Ventas por empleado");
  if (r.porEmpleado.length === 0) nota("Sin ventas este mes.");
  for (const e of r.porEmpleado) fila(`${e.nombre} (${e.ventas} ventas)`, formatQ(e.total));
  if (r.dias.mejor)
    fila(`Mejor día: ${formatFecha(r.dias.mejor.dia)}`, formatQ(r.dias.mejor.total));
  if (r.dias.flojo && r.dias.flojo.dia !== r.dias.mejor?.dia)
    fila(`Día más flojo: ${formatFecha(r.dias.flojo.dia)}`, formatQ(r.dias.flojo.total));

  titulo("Sin movimiento");
  nota(
    r.sinMovimiento.length === 0
      ? "Todos los productos se movieron este mes."
      : r.sinMovimiento.map((p) => p.nombre).join(", "),
  );

  titulo("Mermas");
  if (r.mermas.lista.length === 0) nota("Sin mermas este mes.");
  for (const m of r.mermas.lista)
    fila(
      `${formatFecha(m.fecha)} · ${m.cantidad} × ${m.nombre} · ${m.motivo ?? "Sin motivo"} · ${m.registradoPor}`,
      formatQ(m.valor),
    );
  if (r.mermas.lista.length) fila("Valor perdido", formatQ(r.mermas.valor), true);

  titulo("Vales de descuento");
  if (r.descuentos.lista.length === 0) nota("Sin descuentos este mes.");
  for (const x of r.descuentos.lista)
    fila(
      `${formatFecha(x.fecha)} · Autorizó ${x.autorizo} · ${x.motivo} · ${x.atendio}`,
      formatQ(x.monto),
    );
  if (r.descuentos.lista.length) {
    fila("Autorizados por Paola", formatQ(r.descuentos.porAutorizo.Paola));
    fila("Autorizados por Oscar", formatQ(r.descuentos.porAutorizo.Oscar));
    fila("Total descontado", formatQ(r.descuentos.total), true);
  }

  titulo("Devoluciones y reclamos");
  fila("Devoluciones", String(r.devoluciones.cantidad));
  fila("Valor devuelto", formatQ(r.devoluciones.valorDevuelto));
  fila("Productos defectuosos", String(r.devoluciones.defectuosos));
  fila("Diferencia que pagaron los clientes", formatQ(r.devoluciones.diferenciaPagada));
  fila("Reclamos pendientes", `${r.reclamos.pendientes} · ${formatQ(r.reclamos.valorPendiente)}`);
  fila("Repuestos por el proveedor", String(r.reclamos.repuestos));
  fila("Reembolsado", formatQ(r.reclamos.reembolsado));
  fila("Dado por perdido", formatQ(r.reclamos.perdida));

  titulo("Compras a proveedores");
  if (r.compras.porProveedor.length === 0) nota("Sin compras este mes.");
  for (const p of r.compras.porProveedor) fila(p.nombre, formatQ(p.total));
  if (r.compras.porProveedor.length) fila("Total comprado", formatQ(r.compras.total), true);

  const paginas = doc.getNumberOfPages();
  for (let i = 1; i <= paginas; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...GRIS);
    doc.text(
      `Generado el ${formatFecha(new Date().toISOString())} · Página ${i} de ${paginas}`,
      M,
      alto - 10,
    );
  }
  return doc.output("blob");
}
