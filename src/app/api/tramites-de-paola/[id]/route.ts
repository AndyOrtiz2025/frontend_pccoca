import { NextResponse } from "next/server";
import { quitarTramitePaola } from "@/lib/api-caja";
import { exigirSesion, respuestaDeError } from "@/lib/auth/respuestas";

type Ctx = RouteContext<"/api/tramites-de-paola/[id]">;

/** Quita un trámite que Paola anotó ya entregado (si se equivocó en el cierre). */
export async function DELETE(_request: Request, ctx: Ctx) {
  const sesion = await exigirSesion(["paola"]);
  if (sesion instanceof NextResponse) return sesion;
  try {
    await quitarTramitePaola(sesion.rol, sesion.nombre, (await ctx.params).id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return respuestaDeError(e);
  }
}
