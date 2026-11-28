import { NextResponse } from "next/server";
import { z } from "zod";
import { exigirSesion, leerJson, respuestaDeError } from "@/lib/auth/respuestas";
import { marcarNotificacionesLeidas } from "@/lib/notificaciones";

const leidasSchema = z.union([
  z.object({ todas: z.literal(true) }),
  z.object({ ids: z.array(z.string().max(200)).min(1).max(50) }),
]);

/** Marcar avisos como leídos: { ids: [...] } o { todas: true }. */
export async function POST(request: Request) {
  const sesion = await exigirSesion();
  if (sesion instanceof NextResponse) return sesion;
  const datos = await leerJson(request, leidasSchema);
  if (datos instanceof NextResponse) return datos;
  try {
    marcarNotificacionesLeidas(sesion.rol, sesion.usuario, "todas" in datos ? "todas" : datos.ids);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return respuestaDeError(e);
  }
}
