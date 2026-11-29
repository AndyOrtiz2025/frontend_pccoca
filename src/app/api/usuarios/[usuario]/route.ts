import { NextResponse } from "next/server";
import { editarEmpleado, eliminarEmpleado } from "@/lib/api-usuarios";
import { exigirSesion, leerJson, respuestaDeError } from "@/lib/auth/respuestas";
import { editarEmpleadoSchema } from "@/schemas/usuario.schema";

type Ctx = RouteContext<"/api/usuarios/[usuario]">;

/** Editar nombre y teléfono del empleado. */
export async function PATCH(request: Request, ctx: Ctx) {
  const sesion = await exigirSesion(["oscar"]);
  if (sesion instanceof NextResponse) return sesion;
  const datos = await leerJson(request, editarEmpleadoSchema);
  if (datos instanceof NextResponse) return datos;
  try {
    await editarEmpleado(sesion.rol, (await ctx.params).usuario, datos);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return respuestaDeError(e);
  }
}

/** Eliminar al empleado (su historial de ventas se conserva). */
export async function DELETE(_request: Request, ctx: Ctx) {
  const sesion = await exigirSesion(["oscar"]);
  if (sesion instanceof NextResponse) return sesion;
  try {
    await eliminarEmpleado(sesion.rol, (await ctx.params).usuario);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return respuestaDeError(e);
  }
}
