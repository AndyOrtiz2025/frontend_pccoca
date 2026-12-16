import { NextResponse } from "next/server";
import { asignarContrasena } from "@/lib/api-usuarios";
import { exigirSesion, leerJson, respuestaDeError } from "@/lib/auth/respuestas";
import { asignarContrasenaSchema } from "@/schemas/usuario.schema";

/** Oscar asigna una contraseña nueva al empleado (sin pedir la actual). */
export async function POST(
  request: Request,
  ctx: RouteContext<"/api/usuarios/[usuario]/contrasena">,
) {
  const sesion = await exigirSesion(["oscar"]);
  if (sesion instanceof NextResponse) return sesion;
  const datos = await leerJson(request, asignarContrasenaSchema);
  if (datos instanceof NextResponse) return datos;
  try {
    await asignarContrasena(sesion.rol, (await ctx.params).usuario, datos.nueva);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return respuestaDeError(e);
  }
}
