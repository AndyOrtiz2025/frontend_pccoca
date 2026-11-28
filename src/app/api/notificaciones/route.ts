import { NextResponse } from "next/server";
import { exigirSesion, respuestaDeError } from "@/lib/auth/respuestas";
import { listarNotificaciones } from "@/lib/notificaciones";

/** Avisos de la campanita del usuario que entra. */
export async function GET() {
  const sesion = await exigirSesion();
  if (sesion instanceof NextResponse) return sesion;
  try {
    return NextResponse.json(listarNotificaciones(sesion.rol, sesion.usuario), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (e) {
    return respuestaDeError(e);
  }
}
