import { connection } from "next/server";
import { ListaDevoluciones } from "@/components/devoluciones/ListaDevoluciones";
import { notFound, redirect } from "next/navigation";
import { VistaInventario } from "@/components/inventario/VistaInventario";
import { DetallePedidoVista } from "@/components/pedidos/DetallePedidoVista";
import { FormPedido } from "@/components/pedidos/FormPedido";
import { ListaPedidos } from "@/components/pedidos/ListaPedidos";
import { DetalleProveedorVista } from "@/components/proveedores/DetalleProveedorVista";
import { ListaProveedores } from "@/components/proveedores/ListaProveedores";
import { obtenerDevoluciones, obtenerPedido, obtenerPedidos, obtenerProveedores } from "@/lib/api";
import { obtenerInventario } from "@/lib/api-inventario";
import {
  datosCrearProducto,
  datosDetalleProveedor,
  datosFormularioPedido,
  datosProveedores,
  productosDe,
  RUTAS,
} from "@/lib/paginas-admin";
import type { Dueno } from "@/types/reporte";

/**
 * Pantallas que Paola y Oscar comparten (cada quien con sus categorías). Cada page.tsx solo
 * dice de quién es; así las dos versiones no se separan con el tiempo.
 */

/** Pantalla 17: proveedores que surten sus categorías, compras del mes y reclamos. */
export async function PaginaProveedores({ rol }: { rol: Dueno }) {
  // Usa la hora actual (compras del mes, quién pasa hoy): se arma en cada visita.
  await connection();
  return <ListaProveedores {...await datosProveedores(rol)} />;
}

/** Pantalla 18: detalle del proveedor, su historial de compras y reclamos. */
export async function PaginaProveedor({ rol, id }: { rol: Dueno; id: string }) {
  await connection();
  const datos = await datosDetalleProveedor(rol, id);
  if (!datos) notFound();
  return <DetalleProveedorVista {...datos} />;
}

/** Pedidos a proveedores. */
export async function PaginaPedidos({ rol }: { rol: Dueno }) {
  // Usa la fecha actual (recibidos del mes, quién pasa hoy): se arma en cada visita.
  await connection();
  const [pedidos, proveedores] = await Promise.all([obtenerPedidos(rol), obtenerProveedores()]);
  return <ListaPedidos pedidos={pedidos} proveedores={proveedores} base={RUTAS[rol].pedidos} />;
}

/** Armar un pedido nuevo (con `proveedor` lo deja elegido). */
export async function PaginaNuevoPedido({ rol, proveedor }: { rol: Dueno; proveedor?: unknown }) {
  return (
    <FormPedido
      {...await datosFormularioPedido(rol)}
      proveedorInicial={typeof proveedor === "string" ? proveedor : undefined}
    />
  );
}

/** Un pedido: lo que se pidió, lo que llegó y lo que falta. */
export async function PaginaPedido({ rol, id }: { rol: Dueno; id: string }) {
  const [pedido, productos, crear] = await Promise.all([
    obtenerPedido(rol, id),
    productosDe(rol),
    datosCrearProducto(rol),
  ]);
  if (!pedido) notFound();
  return (
    <DetallePedidoVista
      pedido={pedido}
      productos={productos}
      crear={crear}
      base={RUTAS[rol].pedidos}
      baseProveedores={RUTAS[rol].proveedores}
    />
  );
}

/** Editar un pedido que todavía no ha llegado. */
export async function PaginaEditarPedido({ rol, id }: { rol: Dueno; id: string }) {
  const [pedido, datos] = await Promise.all([obtenerPedido(rol, id), datosFormularioPedido(rol)]);
  if (!pedido) notFound();
  if (pedido.estado !== "pendiente" || pedido.recepciones.length > 0) {
    redirect(`${RUTAS[rol].pedidos}/${id}`);
  }
  return <FormPedido {...datos} pedido={pedido} />;
}

/** Pantalla 28: valor de la bodega, stock y mermas del mes. */
export async function PaginaInventario({ rol }: { rol: Dueno }) {
  // Las mermas son del mes en curso: se arma en cada visita.
  await connection();
  return <VistaInventario inventario={await obtenerInventario(rol)} />;
}

/** Devoluciones de clientes que tocan productos de sus categorías (las hacen los empleados). */
export async function PaginaDevoluciones({ rol }: { rol: Dueno }) {
  // Usa la fecha actual (las del mes): se arma en cada visita.
  await connection();
  return <ListaDevoluciones devoluciones={await obtenerDevoluciones(rol)} />;
}
