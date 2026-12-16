import type { TarjetaSat } from "@/types/proceso";

/** Tamaño de tarjeta de presentación: 8 cm de ancho × 5.5 cm de alto. */
export const ANCHO_TARJETA = 80;
export const ALTO_TARJETA = 55;
/** Teléfonos de PC Coca al pie de la tarjeta (siempre los mismos). */
export const TELEFONOS_TARJETA = "77226949 - 48186937";

const NAVY: [number, number, number] = [20, 33, 61];
const AZUL_SAT: [number, number, number] = [22, 105, 161];
const DORADO: [number, number, number] = [252, 163, 17];
const GRIS: [number, number, number] = [100, 108, 122];
const CELESTE: [number, number, number] = [227, 241, 252];

/** "tarjeta-sat-juan-carlos-castillo.pdf". */
export function nombreArchivoTarjeta(t: Pick<TarjetaSat, "nombre">): string {
  const limpio = t.nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `tarjeta-sat-${limpio || "cliente"}.pdf`;
}

/** Lee una imagen de /public como data URL con su tamaño (para ponerla en el PDF). */
async function imagen(ruta: string): Promise<{ url: string; ancho: number; alto: number }> {
  const blob = await (await fetch(ruta)).blob();
  const url = await new Promise<string>((ok, mal) => {
    const lector = new FileReader();
    lector.onload = () => ok(String(lector.result));
    lector.onerror = () => mal(lector.error);
    lector.readAsDataURL(blob);
  });
  const { width, height } = await createImageBitmap(blob);
  return { url, ancho: width, alto: height };
}

/**
 * Tarjeta que se le entrega al cliente con sus accesos: logo de la SAT y de PC Coca, nombre,
 * NIT y contraseña de Agencia Virtual, correo y su contraseña, y los teléfonos al pie.
 */
export async function crearPdfTarjetaSat(t: TarjetaSat): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const [sat, pccoca] = await Promise.all([
    imagen("/tarjeta/sat.png"),
    imagen("/tarjeta/pccoca.png"),
  ]);
  const doc = new jsPDF({
    unit: "mm",
    format: [ANCHO_TARJETA, ALTO_TARJETA],
    orientation: "landscape",
  });
  doc.setProperties({ title: `Tarjeta SAT · ${t.nombre}` });
  const W = ANCHO_TARJETA;
  const H = ALTO_TARJETA;

  // Borde y logos.
  doc.setDrawColor(...NAVY);
  doc.setLineWidth(0.5);
  doc.roundedRect(1.5, 1.5, W - 3, H - 3, 2, 2, "S");
  const altoSat = 9;
  doc.addImage(sat.url, "PNG", 5, 4.5, (altoSat * sat.ancho) / sat.alto, altoSat);
  const altoPc = 11;
  const anchoPc = (altoPc * pccoca.ancho) / pccoca.alto;
  doc.addImage(pccoca.url, "PNG", W - 5 - anchoPc, 3.5, anchoPc, altoPc);
  doc.setDrawColor(...DORADO);
  doc.setLineWidth(0.6);
  doc.line(5, 16.5, W - 5, 16.5);

  // Nombre del cliente (se achica si es largo).
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...NAVY);
  let tam = 11;
  doc.setFontSize(tam);
  while (doc.getTextWidth(t.nombre) > W - 10 && tam > 7) doc.setFontSize((tam -= 0.5));
  doc.text(t.nombre, W / 2, 21.6, { align: "center" });

  // Dos recuadros: Agencia Virtual y correo.
  const caja = (x: number, titulo: string, filas: [string, string][]) => {
    const ancho = (W - 13) / 2;
    doc.setFillColor(...CELESTE);
    doc.roundedRect(x, 24, ancho, 18.5, 1.2, 1.2, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(5.5);
    doc.setTextColor(...AZUL_SAT);
    doc.text(titulo, x + 2, 27.2);
    filas.forEach(([etiqueta, valor], i) => {
      const y = 31 + i * 5.8;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(5.5);
      doc.setTextColor(...GRIS);
      doc.text(etiqueta, x + 2, y);
      // Letra de ancho fijo para que no se confundan l/1 ni O/0.
      doc.setFont("courier", "bold");
      let t2 = 7.5;
      doc.setFontSize(t2);
      while (doc.getTextWidth(valor) > ancho - 4 && t2 > 4.5) doc.setFontSize((t2 -= 0.25));
      doc.setTextColor(...NAVY);
      doc.text(valor, x + 2, y + 2.8);
    });
  };
  caja(5, "AGENCIA VIRTUAL SAT", [
    ["NIT", t.nit],
    ["Contraseña", t.contrasenaAgencia],
  ]);
  caja(5 + (W - 13) / 2 + 3, "CORREO ELECTRÓNICO", [
    ["Correo", t.correo],
    ["Contraseña", t.contrasenaCorreo],
  ]);

  // Pie con los teléfonos.
  doc.setFillColor(...NAVY);
  doc.roundedRect(5, H - 10.5, W - 10, 6, 1.2, 1.2, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(255, 255, 255);
  doc.text(`PC-coc@: ${TELEFONOS_TARJETA}`, W / 2, H - 6.6, { align: "center" });

  return doc.output("blob");
}
