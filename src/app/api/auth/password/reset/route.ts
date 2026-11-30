import { NextResponse } from "next/server";
import { restablecerConToken } from "@/lib/api-usuarios";
import { leerJson, respuestaDeError } from "@/lib/auth/respuestas";
import { restablecerSchema } from "@/schemas/usuario.schema";

/**
 * Guardar la nueva contraseña con el token del correo (un solo uso, vence en 30 minutos).
 * Equivale a POST /api/v1/auth/password/reset del backend.
 */
export async function POST(request: Request) {
  const datos = await leerJson(request, restablecerSchema);
  if (datos instanceof NextResponse) return datos;
  try {
    // TODO(backend): llamar a `${BACKEND_URL}/api/v1/auth/password/reset`.
    await restablecerConToken(datos.token, datos.nueva);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return respuestaDeError(e);
  }
}
