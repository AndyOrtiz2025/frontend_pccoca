import { NextResponse } from "next/server";
import { cambiarActivoEmpleado } from "@/lib/api-usuarios";
import { exigirSesion, leerJson, respuestaDeError } from "@/lib/auth/respuestas";
import { activoSchema } from "@/schemas/usuario.schema";

/** Desactivar (no entra y se le cierra la sesión) o reactivar. */
export async function POST(request: Request, ctx: RouteContext<"/api/usuarios/[usuario]/activo">) {
  const sesion = await exigirSesion(["oscar"]);
  if (sesion instanceof NextResponse) return sesion;
  const datos = await leerJson(request, activoSchema);
  if (datos instanceof NextResponse) return datos;
  try {
    await cambiarActivoEmpleado(sesion.rol, (await ctx.params).usuario, datos.activo);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return respuestaDeError(e);
  }
}
