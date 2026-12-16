import { NextResponse } from "next/server";
import { editarRecordatorio, eliminarRecordatorio } from "@/lib/api-recordatorios";
import { exigirSesion, leerJson, respuestaDeError } from "@/lib/auth/respuestas";
import { recordatorioSchema } from "@/schemas/recordatorio.schema";

type Ctx = RouteContext<"/api/recordatorios/[id]">;

/** Editar: empieza de nuevo desde la fecha elegida. */
export async function PATCH(request: Request, ctx: Ctx) {
  const sesion = await exigirSesion(["paola", "oscar"]);
  if (sesion instanceof NextResponse) return sesion;
  const datos = await leerJson(request, recordatorioSchema);
  if (datos instanceof NextResponse) return datos;
  try {
    const { id } = await ctx.params;
    return NextResponse.json({ recordatorio: await editarRecordatorio(sesion.rol, id, datos) });
  } catch (e) {
    return respuestaDeError(e);
  }
}

/** Eliminar uno que ya está terminado. */
export async function DELETE(_request: Request, ctx: Ctx) {
  const sesion = await exigirSesion(["paola", "oscar"]);
  if (sesion instanceof NextResponse) return sesion;
  try {
    await eliminarRecordatorio(sesion.rol, (await ctx.params).id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return respuestaDeError(e);
  }
}
