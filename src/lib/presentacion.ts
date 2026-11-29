import type { Presentacion } from "@/types/producto";

/** Nombres de paquete más comunes en el negocio, con su plural. "Otro" permite escribir uno. */
export const NOMBRES_PAQUETE: { singular: string; plural: string }[] = [
  { singular: "Caja", plural: "Cajas" },
  { singular: "Paquete", plural: "Paquetes" },
  { singular: "Bolsa", plural: "Bolsas" },
  { singular: "Resma", plural: "Resmas" },
  { singular: "Docena", plural: "Docenas" },
  { singular: "Ciento", plural: "Cientos" },
  { singular: "Fardo", plural: "Fardos" },
  { singular: "Rollo", plural: "Rollos" },
  { singular: "Block", plural: "Blocks" },
  { singular: "Bote", plural: "Botes" },
  { singular: "Tubo", plural: "Tubos" },
  { singular: "Sobre", plural: "Sobres" },
  { singular: "Estuche", plural: "Estuches" },
  { singular: "Blíster", plural: "Blísteres" },
  { singular: "Display", plural: "Displays" },
  { singular: "Set", plural: "Sets" },
];

/** Cómo se llama lo que se vende suelto. "Otro" permite escribir uno. */
export const NOMBRES_UNIDAD: { singular: string; plural: string }[] = [
  { singular: "Unidad", plural: "Unidades" },
  { singular: "Metro", plural: "Metros" },
  { singular: "Yarda", plural: "Yardas" },
  { singular: "Pliego", plural: "Pliegos" },
  { singular: "Hoja", plural: "Hojas" },
  { singular: "Pieza", plural: "Piezas" },
  { singular: "Par", plural: "Pares" },
  { singular: "Libra", plural: "Libras" },
];

type ConMedidas = { nombreUnidad?: string; fraccionable?: { nombrePaquete?: string } };

/** "Metro", "Yarda"…; "Unidad" si no tiene nombre. */
export function nombreUnidad(p: { nombreUnidad?: string }): string {
  return p.nombreUnidad?.trim() || "Unidad";
}

/** ¿La unidad tiene un nombre propio (metro, yarda…) y no es la "unidad" de siempre? */
export function tieneUnidadPropia(p: { nombreUnidad?: string }): boolean {
  return nombreUnidad(p).toLowerCase() !== "unidad";
}

/** "Caja" para un producto en cajas; "Paquete" si no tiene nombre. */
export function nombrePaquete(p: { fraccionable?: { nombrePaquete?: string } }): string {
  return p.fraccionable?.nombrePaquete?.trim() || "Paquete";
}

/** Plural de un nombre de paquete o de unidad: conocidos de las listas, o la regla del español. */
export function pluralPaquete(singular: string): string {
  const conocido = [...NOMBRES_PAQUETE, ...NOMBRES_UNIDAD].find(
    (n) => n.singular.toLowerCase() === singular.toLowerCase(),
  );
  if (conocido) return conocido.plural;
  if (/[aeiouáéó]$/i.test(singular)) return `${singular}s`;
  if (/z$/i.test(singular)) return `${singular.slice(0, -1)}ces`;
  // Cartón → Cartones: la tilde de la última sílaba se pierde al agregar "es".
  const sinTilde = singular.replace(/[áéíóú](?=[ns]$)/i, (v) => v.normalize("NFD")[0]!);
  return `${sinTilde}es`;
}

/** "3 cajas", "1 caja", "5 unidades", "15 metros". En minúscula para usar dentro de una frase. */
export function cantidadCon(p: ConMedidas, presentacion: Presentacion, cantidad: number): string {
  const s = presentacion === "unidad" ? nombreUnidad(p) : nombrePaquete(p);
  return `${cantidad} ${(cantidad === 1 ? s : pluralPaquete(s)).toLowerCase()}`;
}

/** "Por unidad" / "Por metro" / "Por caja". */
export function etiquetaPresentacion(p: ConMedidas, presentacion: Presentacion): string {
  return `Por ${(presentacion === "unidad" ? nombreUnidad(p) : nombrePaquete(p)).toLowerCase()}`;
}

/** "sueltas" o "sueltos" según el nombre: la yarda, la hoja (sueltas); el metro, el pliego (sueltos). */
export function adjetivoSuelto(singular: string, cantidad: number): string {
  const femenino = /(a|d)$/i.test(singular.trim());
  return `suelt${femenino ? "a" : "o"}${cantidad === 1 ? "" : "s"}`;
}

/** Lo suelto de un fraccionable: "5 sueltas" o "120 metros sueltos". */
export function sueltasCon(p: ConMedidas, cantidad: number): string {
  if (!tieneUnidadPropia(p)) return `${cantidad} ${adjetivoSuelto("unidad", cantidad)}`;
  return `${cantidadCon(p, "unidad", cantidad)} ${adjetivoSuelto(nombreUnidad(p), cantidad)}`;
}

/** "unidades sueltas" o "metros sueltos" (en frases como "No quedan …"). */
export function nombreSueltas(p: ConMedidas): string {
  const u = nombreUnidad(p);
  return `${pluralPaquete(u).toLowerCase()} ${adjetivoSuelto(u, 2)}`;
}
