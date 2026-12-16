import { NextResponse } from "next/server";
import { borrarTarjetaSat, guardarTarjetaSat } from "@/lib/api";
import { exigirSesion, leerJson, respuestaDeError } from "@/lib/auth/respuestas";
import { tarjetaSatSchema } from "@/schemas/proceso.schema";

/** Paola llena (o corrige) la tarjeta SAT de un trámite que la lleva. */
export async function POST(request: Request, ctx: RouteContext<"/api/procesos/[id]/tarjeta">) {
  const sesion = await exigirSesion(["paola"]);
  if (sesion instanceof NextResponse) return sesion;
  const datos = await leerJson(request, tarjetaSatSchema);
  if (datos instanceof NextResponse) return datos;
  const { id } = await ctx.params;
  try {
    const tarjeta = await guardarTarjetaSat(sesion.rol, id, datos, sesion.nombre);
    return NextResponse.json({ tarjeta });
  } catch (e) {
    return respuestaDeError(e);
  }
}

/** Paola borra los datos de la tarjeta cuando ya no se usan. */
export async function DELETE(_request: Request, ctx: RouteContext<"/api/procesos/[id]/tarjeta">) {
  const sesion = await exigirSesion(["paola"]);
  if (sesion instanceof NextResponse) return sesion;
  const { id } = await ctx.params;
  try {
    await borrarTarjetaSat(sesion.rol, id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return respuestaDeError(e);
  }
}
