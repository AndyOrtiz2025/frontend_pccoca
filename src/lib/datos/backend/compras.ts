import "server-only";
import type { Contrato } from "@/lib/datos/fuente";
import type * as Mock from "@/lib/datos/mock/api";
import type {
  DetallePedido,
  EstadoPedido,
  Pedido,
  PendienteAnterior,
  ResultadoRecepcion,
  ResumenPedido,
} from "@/types/pedido";
import type { Reclamo, ResultadoCompra } from "@/types/proveedor";
import { ErrorBackend, llamarBackend } from "./cliente";

/**
 * Compras, reclamos y pedidos contra el backend. Quién registra lo pone el backend con la sesión;
 * cada admin ve solo lo suyo. La clave de idempotencia de la ruta viaja sola en la cabecera.
 */
export const registrarCompra: Contrato<typeof Mock.registrarCompra> = (_rol, datos) =>
  llamarBackend<ResultadoCompra>("/compras", { metodo: "POST", cuerpo: datos });

export const resolverReclamo: Contrato<typeof Mock.resolverReclamo> = (_rol, id, datos) =>
  llamarBackend<Reclamo>(`/reclamos/${encodeURIComponent(id)}/resolver`, {
    metodo: "POST",
    cuerpo: datos,
  });

const pedido = (id: string) => `/pedidos/${encodeURIComponent(id)}`;

export const obtenerPedidos: Contrato<typeof Mock.obtenerPedidos> = () =>
  llamarBackend<ResumenPedido[]>("/pedidos");

export const obtenerPedido: Contrato<typeof Mock.obtenerPedido> = async (_rol, id) => {
  try {
    return await llamarBackend<DetallePedido>(pedido(id));
  } catch (e) {
    if (e instanceof ErrorBackend && e.status === 404) return null;
    throw e;
  }
};

export const obtenerPendientesAnteriores: Contrato<typeof Mock.obtenerPendientesAnteriores> = (
  _rol,
  proveedorId,
  excepto,
) =>
  llamarBackend<PendienteAnterior[]>("/pedidos/pendientes", {
    consulta: { proveedorId, excepto },
  });

export const crearPedido: Contrato<typeof Mock.crearPedido> = (_rol, datos) =>
  llamarBackend<Pedido>("/pedidos", { metodo: "POST", cuerpo: datos });

export const editarPedido: Contrato<typeof Mock.editarPedido> = (_rol, id, datos) =>
  llamarBackend<Pedido>(pedido(id), { metodo: "PATCH", cuerpo: datos });

export const recibirPedido: Contrato<typeof Mock.recibirPedido> = (_rol, id, datos) =>
  llamarBackend<ResultadoRecepcion>(`${pedido(id)}/recibir`, { metodo: "POST", cuerpo: datos });

export const cerrarPedido: Contrato<typeof Mock.cerrarPedido> = async (_rol, id) =>
  (await llamarBackend<{ estado: EstadoPedido }>(`${pedido(id)}/cerrar`, { metodo: "POST" }))
    .estado;
