import { NextResponse, type NextRequest } from "next/server";
import { exigirSesion, leerJson, respuestaDeError } from "@/lib/auth/respuestas";
import {
  eliminarNotificaciones,
  listarNotificaciones,
  todasLasNotificaciones,
} from "@/lib/notificaciones";
import { eliminarAvisosSchema } from "@/schemas/notificacion.schema";

/** Avisos del usuario que entra: los de la campanita, o todos con `?todas=1`. */
export async function GET(request: NextRequest) {
  const sesion = await exigirSesion();
  if (sesion instanceof NextResponse) return sesion;
  try {
    const cuerpo =
      request.nextUrl.searchParams.get("todas") === "1"
        ? { lista: await todasLasNotificaciones(sesion.rol, sesion.usuario) }
        : await listarNotificaciones(sesion.rol, sesion.usuario);
    return NextResponse.json(cuerpo, { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) {
    return respuestaDeError(e);
  }
}

/** Eliminar avisos: { ids: [...] } o { leidas: true }. Cada quien los suyos. */
export async function DELETE(request: Request) {
  const sesion = await exigirSesion();
  if (sesion instanceof NextResponse) return sesion;
  const datos = await leerJson(request, eliminarAvisosSchema);
  if (datos instanceof NextResponse) return datos;
  try {
    const eliminadas = await eliminarNotificaciones(
      sesion.rol,
      sesion.usuario,
      "leidas" in datos ? "leidas" : datos.ids,
    );
    return NextResponse.json({ eliminadas });
  } catch (e) {
    return respuestaDeError(e);
  }
}
