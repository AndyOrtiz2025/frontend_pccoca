import { NextResponse } from "next/server";
import { agregarAdelanto } from "@/lib/api-reportes";
import { exigirSesion, leerJson, respuestaDeError } from "@/lib/auth/respuestas";
import { adelantoSchema } from "@/schemas/caja.schema";

type Ctx = RouteContext<"/api/gastos/[id]/adelantos">;

/** Adelanto a un gasto del mes (Paola u Oscar, cada quien los suyos). */
export async function POST(request: Request, ctx: Ctx) {
  const sesion = await exigirSesion(["paola", "oscar"]);
  if (sesion instanceof NextResponse) return sesion;
  const datos = await leerJson(request, adelantoSchema);
  if (datos instanceof NextResponse) return datos;
  const { id } = await ctx.params;
  try {
    await agregarAdelanto(sesion.rol, sesion.nombre, id, datos);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return respuestaDeError(e);
  }
}
