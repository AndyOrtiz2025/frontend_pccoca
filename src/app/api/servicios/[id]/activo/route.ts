import { NextResponse } from "next/server";
import { z } from "zod";
import { cambiarActivoServicio } from "@/lib/api-servicios";
import { exigirSesion, leerJson, respuestaDeError } from "@/lib/auth/respuestas";

const activoSchema = z.object({ activo: z.boolean() });

/** Desactivar o reactivar un servicio del catálogo (solo Oscar). */
export async function POST(request: Request, ctx: RouteContext<"/api/servicios/[id]/activo">) {
  const sesion = await exigirSesion(["oscar"]);
  if (sesion instanceof NextResponse) return sesion;
  const datos = await leerJson(request, activoSchema);
  if (datos instanceof NextResponse) return datos;
  try {
    await cambiarActivoServicio(sesion.rol, (await ctx.params).id, datos.activo);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return respuestaDeError(e);
  }
}
