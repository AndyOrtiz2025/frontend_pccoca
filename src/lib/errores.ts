import type { ProductoParecido } from "@/types/producto";

/**
 * Errores conocidos de la capa de datos. Los lanzan tanto los datos de prueba como el cliente del
 * backend, y `respuestaDeError` (lib/auth/respuestas.ts) los convierte en la respuesta HTTP.
 */

/** El rol no puede hacer esto (HTTP 403). */
export class SinPermisoError extends Error {
  constructor() {
    super("No tienes permiso para ver esta información");
    this.name = "SinPermisoError";
  }
}

/** Error de una regla de negocio: se muestra tal cual al usuario (HTTP 409). */
export class ReglaNegocioError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ReglaNegocioError";
  }
}

/**
 * Ya hay un producto con un nombre igual o parecido. No es un bloqueo: Paola u Oscar pueden
 * confirmar que es otro producto y guardarlo igual (sección de duplicados, PR #26).
 */
export class ProductoParecidoError extends ReglaNegocioError {
  constructor(readonly parecidos: ProductoParecido[]) {
    super(
      parecidos[0]?.igual
        ? `Ya existe un producto con ese nombre: "${parecidos[0].nombre}" (${parecidos[0].codigo})`
        : "Hay productos con un nombre parecido",
    );
    this.name = "ProductoParecidoError";
  }
}
