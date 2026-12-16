import { NextResponse } from "next/server";
import { marcarEntendido } from "@/lib/api-comentarios";
import { exigirSesion, respuestaDeError } from "@/lib/auth/respuestas";

/** "Entendido": el comentario pasa a la pestaña de entendidos. */
export async function POST(
  _request: Request,
  ctx: RouteContext<"/api/comentarios/[id]/entendido">,
) {
  const sesion = await exigirSesion(["paola", "oscar"]);
  if (sesion instanceof NextResponse) return sesion;
  const { id } = await ctx.params;
  try {
    await marcarEntendido(sesion.rol, id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return respuestaDeError(e);
  }
}
