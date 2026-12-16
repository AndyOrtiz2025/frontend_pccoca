/** Números de los badges del menú y de la campanita. Los calcula obtenerContadores() en lib/api.ts. */
export type Contadores = Partial<Record<ClaveContador, number>>;

/** Claves de los contadores que muestra el menú (los calcula obtenerContadores en lib/api.ts). */
export type ClaveContador =
  "pendientes" | "carrito" | "entradas" | "comentarios" | "notificaciones" | "recordatorios";
