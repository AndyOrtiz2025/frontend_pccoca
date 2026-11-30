import { NextResponse } from "next/server";
import { exigirSesion, leerJson, respuestaDeError } from "@/lib/auth/respuestas";
import { marcarNotificacionesLeidas } from "@/lib/notificaciones";
import { leidasSchema } from "@/schemas/notificacion.schema";

/** Marcar avisos como leídos: { ids: [...] } o { todas: true }. */
export async function POST(request: Request) {
  const sesion = await exigirSesion();
  if (sesion instanceof NextResponse) return sesion;
  const datos = await leerJson(request, leidasSchema);
  if (datos instanceof NextResponse) return datos;
  try {
    await marcarNotificacionesLeidas(
      sesion.rol,
      sesion.usuario,
      "todas" in datos ? "todas" : datos.ids,
    );
    return NextResponse.json({ ok: true });
  } catch (e) {
    return respuestaDeError(e);
  }
}
