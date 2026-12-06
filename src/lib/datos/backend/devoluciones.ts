import "server-only";
import type { Contrato } from "@/lib/datos/fuente";
import type * as Mock from "@/lib/datos/mock/api";
import type { Devolucion, ResultadoDevolucion, VentaParaDevolucion } from "@/types/devolucion";
import { ErrorBackend, llamarBackend } from "./cliente";

/**
 * Devoluciones contra el backend. Quién atendió lo pone el backend con la sesión; los precios y
 * el saldo también. La clave de idempotencia de la ruta viaja sola en la cabecera.
 */
export const buscarVentaParaDevolucion: Contrato<typeof Mock.buscarVentaParaDevolucion> = async (
  numero,
) => {
  try {
    return await llamarBackend<VentaParaDevolucion>("/devoluciones/venta", {
      consulta: { numero },
    });
  } catch (e) {
    if (e instanceof ErrorBackend && e.status === 404) return null;
    throw e;
  }
};

export const registrarDevolucion: Contrato<typeof Mock.registrarDevolucion> = (datos) =>
  llamarBackend<ResultadoDevolucion>("/devoluciones", { metodo: "POST", cuerpo: datos });

/** El empleado ve todas; Paola y Oscar, las de sus categorías (lo filtra el backend). */
export const obtenerDevoluciones: Contrato<typeof Mock.obtenerDevoluciones> = () =>
  llamarBackend<Devolucion[]>("/devoluciones");
