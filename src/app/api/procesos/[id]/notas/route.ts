import { NextResponse } from "next/server";
import { agregarNotaProceso } from "@/lib/api";
import { exigirSesion, leerJson, respuestaDeError } from "@/lib/auth/respuestas";
import { notaProcesoSchema } from "@/schemas/proceso.schema";

/**
 * Nota del trámite o servicio: Paola u Oscar le escriben al mostrador y el mostrador
 * (Empleado) les responde. A quien no la escribió le llega el aviso.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/procesos/[id]/notas">) {
  const sesion = await exigirSesion(["paola", "oscar", "empleado"]);
  if (sesion instanceof NextResponse) return sesion;
  const datos = await leerJson(request, notaProcesoSchema);
  if (datos instanceof NextResponse) return datos;
  const { id } = await ctx.params;
  try {
    await agregarNotaProceso(sesion.rol, id, sesion.nombre, datos.texto, sesion.usuario);
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (e) {
    return respuestaDeError(e);
  }
}
