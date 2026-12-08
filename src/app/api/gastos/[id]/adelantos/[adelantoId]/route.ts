import { NextResponse } from "next/server";
import { quitarAdelanto } from "@/lib/api-reportes";
import { exigirSesion, respuestaDeError } from "@/lib/auth/respuestas";
import { mesSchema } from "@/schemas/reporte.schema";

type Ctx = RouteContext<"/api/gastos/[id]/adelantos/[adelantoId]">;

/** Quitar un adelanto: DELETE /api/gastos/[id]/adelantos/[adelantoId]?mes=2026-11 */
export async function DELETE(request: Request, ctx: Ctx) {
  const sesion = await exigirSesion(["paola", "oscar"]);
  if (sesion instanceof NextResponse) return sesion;
  const mes = mesSchema.safeParse(new URL(request.url).searchParams.get("mes"));
  if (!mes.success) return NextResponse.json({ error: "Mes no válido" }, { status: 400 });
  const { id, adelantoId } = await ctx.params;
  try {
    await quitarAdelanto(sesion.rol, id, adelantoId, mes.data);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return respuestaDeError(e);
  }
}
