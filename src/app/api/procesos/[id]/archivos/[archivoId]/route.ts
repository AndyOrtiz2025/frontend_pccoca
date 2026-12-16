import { NextResponse } from "next/server";
import { quitarArchivoProceso } from "@/lib/api";
import { exigirSesion, respuestaDeError } from "@/lib/auth/respuestas";

/** Quitar un archivo para entregar (se borra). */
export async function DELETE(
  _request: Request,
  ctx: RouteContext<"/api/procesos/[id]/archivos/[archivoId]">,
) {
  const sesion = await exigirSesion(["paola", "oscar"]);
  if (sesion instanceof NextResponse) return sesion;
  const { id, archivoId } = await ctx.params;
  try {
    await quitarArchivoProceso(sesion.rol, id, archivoId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return respuestaDeError(e);
  }
}
