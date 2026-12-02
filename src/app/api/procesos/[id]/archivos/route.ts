import { NextResponse } from "next/server";
import { subirArchivosProceso } from "@/lib/api";
import { exigirSesion, leerArchivos, respuestaDeError } from "@/lib/auth/respuestas";

/**
 * Archivos para entregar al cliente (multipart "archivos", hasta 5 por vez, 5 MB cada uno):
 * Paola en sus trámites y Oscar en sus servicios. El mostrador los descarga al entregar.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/procesos/[id]/archivos">) {
  const sesion = await exigirSesion(["paola", "oscar"]);
  if (sesion instanceof NextResponse) return sesion;
  const archivos = await leerArchivos(request);
  if (archivos instanceof NextResponse) return archivos;
  const { id } = await ctx.params;
  try {
    const subidos = await subirArchivosProceso(sesion.rol, id, archivos, sesion.nombre);
    return NextResponse.json({ archivos: subidos }, { status: 201 });
  } catch (e) {
    return respuestaDeError(e);
  }
}
