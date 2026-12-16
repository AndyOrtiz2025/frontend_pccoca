import type { AlertaStock, NivelStock } from "@/types/producto";

/**
 * Semáforo de stock (lo define Paola u Oscar en cada producto, en unidades):
 * - Rojo (bajo): agotado, o con `alerta.bajo` unidades o menos.
 * - Naranja (medio): con `alerta.medio` unidades o menos.
 * - Verde (alto): más de `alerta.medio`.
 */
export function nivelStock(disponible: number, alerta: AlertaStock): NivelStock {
  if (disponible <= 0 || disponible <= alerta.bajo) return "critico";
  return disponible <= alerta.medio ? "bajo" : "ok";
}

/** Nombre del semáforo para Paola y Oscar: Alto, Medio, Bajo o Agotado. */
export function nombreNivel(nivel: NivelStock, disponible: number): string {
  if (disponible <= 0) return "Agotado";
  return { ok: "Alto", bajo: "Medio", critico: "Bajo" }[nivel];
}

/**
 * Texto del semáforo. No revela la cantidad exacta: el Empleado solo ve la banderita.
 */
export function etiquetaStock(nivel: NivelStock, disponible: number): string {
  if (nivel === "ok") return "Disponible";
  if (nivel === "bajo") return "Stock medio";
  return disponible <= 0 ? "Agotado" : "Stock bajo";
}
