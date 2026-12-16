import { NextResponse } from "next/server";
import { borrarNota, editarNota } from "@/lib/api-comentarios";
import { exigirSesion, leerJson, respuestaDeError } from "@/lib/auth/respuestas";
import { notaPersonalSchema } from "@/schemas/comentario.schema";

type Ctx = RouteContext<"/api/notas/[id]">;

export async function PATCH(request: Request, ctx: Ctx) {
  const sesion = await exigirSesion(["paola", "oscar"]);
  if (sesion instanceof NextResponse) return sesion;
  const datos = await leerJson(request, notaPersonalSchema);
  if (datos instanceof NextResponse) return datos;
  const { id } = await ctx.params;
  try {
    await editarNota(sesion.rol, id, datos);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return respuestaDeError(e);
  }
}

export async function DELETE(_request: Request, ctx: Ctx) {
  const sesion = await exigirSesion(["paola", "oscar"]);
  if (sesion instanceof NextResponse) return sesion;
  const { id } = await ctx.params;
  try {
    await borrarNota(sesion.rol, id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return respuestaDeError(e);
  }
}
