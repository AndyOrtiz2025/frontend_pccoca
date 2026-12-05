import { NextResponse } from "next/server";
import { respuestaDeError } from "@/lib/auth/respuestas";
import { llamarBackend } from "@/lib/datos/backend/cliente";
import { usarMocks } from "@/lib/datos/fuente";

/**
 * Aviso de actividad: una persona hizo clic o escribió (lo manda `AvisoActividad` como mucho una
 * vez por minuto). Con el backend renueva la sesión, que se cierra a los 60 minutos sin uso; las
 * lecturas automáticas (campanita, pantallas que se actualizan solas) no la renuevan.
 * Si la sesión ya terminó responde 401 y la pantalla vuelve a elegir perfil.
 */
export async function POST() {
  if (usarMocks()) return new NextResponse(null, { status: 204 });
  try {
    await llamarBackend("/auth/actividad", { metodo: "POST" });
    return new NextResponse(null, { status: 204 });
  } catch (e) {
    return respuestaDeError(e);
  }
}
