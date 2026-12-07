import { NextResponse } from "next/server";
import { quitarExterno } from "@/lib/api-caja";
import { exigirSesion, respuestaDeError } from "@/lib/auth/respuestas";
import { diaSchema } from "@/schemas/caja.schema";

type Ctx = RouteContext<"/api/caja/dias/[dia]/externos/[id]">;

export async function DELETE(_request: Request, ctx: Ctx) {
  const sesion = await exigirSesion(["paola"]);
  if (sesion instanceof NextResponse) return sesion;
  const { dia, id } = await ctx.params;
  const d = diaSchema.safeParse(dia);
  if (!d.success) return NextResponse.json({ error: "Fecha no válida" }, { status: 400 });
  try {
    return NextResponse.json(await quitarExterno(sesion.rol, d.data, id));
  } catch (e) {
    return respuestaDeError(e);
  }
}
