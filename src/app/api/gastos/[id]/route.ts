import { NextResponse } from "next/server";
import { editarGasto, quitarGasto } from "@/lib/api-reportes";
import { exigirSesion, leerJson, respuestaDeError } from "@/lib/auth/respuestas";
import { gastoSchema, mesSchema } from "@/schemas/reporte.schema";

type Ctx = RouteContext<"/api/gastos/[id]">;

export async function PATCH(request: Request, ctx: Ctx) {
  const sesion = await exigirSesion(["paola", "oscar"]);
  if (sesion instanceof NextResponse) return sesion;
  const datos = await leerJson(request, gastoSchema);
  if (datos instanceof NextResponse) return datos;
  const { id } = await ctx.params;
  try {
    await editarGasto(sesion.rol, id, datos);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return respuestaDeError(e);
  }
}

/** Quitar un gasto: DELETE /api/gastos/[id]?mes=2026-11 */
export async function DELETE(request: Request, ctx: Ctx) {
  const sesion = await exigirSesion(["paola", "oscar"]);
  if (sesion instanceof NextResponse) return sesion;
  const mes = mesSchema.safeParse(new URL(request.url).searchParams.get("mes"));
  if (!mes.success) return NextResponse.json({ error: "Mes no válido" }, { status: 400 });
  const { id } = await ctx.params;
  try {
    await quitarGasto(sesion.rol, id, mes.data);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return respuestaDeError(e);
  }
}
