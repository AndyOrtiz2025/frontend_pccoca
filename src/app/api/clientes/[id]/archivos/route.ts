import { NextResponse, type NextRequest } from "next/server";
import { subirArchivosCliente } from "@/lib/api-clientes";
import { exigirSesion, leerArchivos, respuestaDeError } from "@/lib/auth/respuestas";

/** Subir archivos del cliente (multipart: "archivos", hasta 5 por vez, 5 MB cada uno). */
export async function POST(request: NextRequest, ctx: RouteContext<"/api/clientes/[id]/archivos">) {
  const sesion = await exigirSesion(["paola"]);
  if (sesion instanceof NextResponse) return sesion;
  const archivos = await leerArchivos(request);
  if (archivos instanceof NextResponse) return archivos;
  const { id } = await ctx.params;
  try {
    const subidos = await subirArchivosCliente(sesion.rol, id, archivos);
    return NextResponse.json({ archivos: subidos }, { status: 201 });
  } catch (e) {
    return respuestaDeError(e);
  }
}
