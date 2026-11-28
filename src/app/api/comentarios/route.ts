import { NextResponse } from "next/server";
import { enviarComentario, obtenerEnviados } from "@/lib/api-comentarios";
import { exigirSesion, leerJson, respuestaDeError } from "@/lib/auth/respuestas";
import { comentarioSchema } from "@/schemas/comentario.schema";

/** El Empleado manda un comentario a Paola u Oscar. */
export async function POST(request: Request) {
  const sesion = await exigirSesion(["empleado"]);
  if (sesion instanceof NextResponse) return sesion;
  const datos = await leerJson(request, comentarioSchema);
  if (datos instanceof NextResponse) return datos;
  try {
    const c = await enviarComentario(sesion.rol, sesion.usuario, sesion.nombre, datos);
    return NextResponse.json({ id: c.id }, { status: 201 });
  } catch (e) {
    return respuestaDeError(e);
  }
}

/** "Enviados" del Empleado: sus comentarios con su estado. */
export async function GET() {
  const sesion = await exigirSesion(["empleado"]);
  if (sesion instanceof NextResponse) return sesion;
  try {
    const enviados = await obtenerEnviados(sesion.rol, sesion.usuario);
    return NextResponse.json({ enviados }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) {
    return respuestaDeError(e);
  }
}
