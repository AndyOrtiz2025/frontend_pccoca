import { NextResponse } from "next/server";
import { cambiarPrecioProducto, cancelarPrecioProgramado } from "@/lib/api";
import { exigirSesion, leerJson, respuestaDeError } from "@/lib/auth/respuestas";
import { nuevoPrecioSchema } from "@/schemas/pedido.schema";

/**
 * Nuevo precio (desde el aviso de "cambió el costo" o el inventario): ahora, o programado
 * para cuando se acaben las unidades de compras anteriores.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/productos/[id]/precio">) {
  const sesion = await exigirSesion(["paola", "oscar"]);
  if (sesion instanceof NextResponse) return sesion;
  const datos = await leerJson(request, nuevoPrecioSchema);
  if (datos instanceof NextResponse) return datos;
  const { id } = await ctx.params;
  try {
    const r = await cambiarPrecioProducto(sesion.rol, id, datos, sesion.nombre);
    return NextResponse.json({ ok: true, programado: r.programado });
  } catch (e) {
    return respuestaDeError(e);
  }
}

/** Quitar el precio programado (se queda el de hoy). */
export async function DELETE(_request: Request, ctx: RouteContext<"/api/productos/[id]/precio">) {
  const sesion = await exigirSesion(["paola", "oscar"]);
  if (sesion instanceof NextResponse) return sesion;
  const { id } = await ctx.params;
  try {
    await cancelarPrecioProgramado(sesion.rol, id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return respuestaDeError(e);
  }
}
