import { NextResponse } from "next/server";
import { marcarEntregado } from "@/lib/api";
import { exigirSesion, respuestaDeError } from "@/lib/auth/respuestas";
import { entregaSchema } from "@/schemas/caja.schema";

/**
 * El Empleado marca "Entregado" cuando el cliente recoge (sección 8.11). Sin cuerpo: pagó todo.
 * Con `pagaraDespues`: lo que falta se carga a su cuenta de Pendientes.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/procesos/[id]/entregar">) {
  const sesion = await exigirSesion(["empleado"]);
  if (sesion instanceof NextResponse) return sesion;
  const { id } = await ctx.params;
  const cuerpo: unknown = await request.json().catch(() => null);
  let pago;
  if (cuerpo !== null) {
    const r = entregaSchema.safeParse(cuerpo);
    if (!r.success)
      return NextResponse.json(
        { error: r.error.issues[0]?.message ?? "Datos inválidos" },
        { status: 400 },
      );
    pago = r.data;
  }
  try {
    await marcarEntregado(id, sesion.nombre, undefined, pago);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return respuestaDeError(e);
  }
}
