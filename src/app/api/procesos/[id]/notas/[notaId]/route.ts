import { NextResponse } from "next/server";
import { editarNotaProceso } from "@/lib/api";
import { exigirSesion, leerJson, respuestaDeError } from "@/lib/auth/respuestas";
import { notaProcesoSchema } from "@/schemas/proceso.schema";

/** Corregir una nota propia (Paola, Oscar o el mostrador). Nadie edita las ajenas. */
export async function PATCH(
  request: Request,
  ctx: RouteContext<"/api/procesos/[id]/notas/[notaId]">,
) {
  const sesion = await exigirSesion(["paola", "oscar", "empleado"]);
  if (sesion instanceof NextResponse) return sesion;
  const datos = await leerJson(request, notaProcesoSchema);
  if (datos instanceof NextResponse) return datos;
  const { id, notaId } = await ctx.params;
  try {
    await editarNotaProceso(sesion.rol, id, notaId, datos.texto, sesion.usuario);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return respuestaDeError(e);
  }
}
