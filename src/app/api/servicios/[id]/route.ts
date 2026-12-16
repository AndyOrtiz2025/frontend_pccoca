import { NextResponse } from "next/server";
import { editarServicio } from "@/lib/api-servicios";
import { exigirSesion, leerJson, respuestaDeError } from "@/lib/auth/respuestas";
import { servicioSchema } from "@/schemas/servicio.schema";

/** Editar un servicio (si cambia el precio, queda guardado quién y cuándo). */
export async function PATCH(request: Request, ctx: RouteContext<"/api/servicios/[id]">) {
  const sesion = await exigirSesion(["oscar"]);
  if (sesion instanceof NextResponse) return sesion;
  const datos = await leerJson(request, servicioSchema);
  if (datos instanceof NextResponse) return datos;
  try {
    await editarServicio(sesion.rol, (await ctx.params).id, datos, sesion.nombre);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return respuestaDeError(e);
  }
}
