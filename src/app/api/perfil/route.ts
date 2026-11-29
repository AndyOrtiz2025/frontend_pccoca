import { NextResponse } from "next/server";
import { editarPerfil } from "@/lib/api-usuarios";
import { exigirSesion, leerJson, respuestaDeError } from "@/lib/auth/respuestas";
import { perfilSchema } from "@/schemas/usuario.schema";

/** Paola u Oscar editan su nombre, correo y teléfono. */
export async function PATCH(request: Request) {
  const sesion = await exigirSesion(["paola", "oscar"]);
  if (sesion instanceof NextResponse) return sesion;
  const datos = await leerJson(request, perfilSchema);
  if (datos instanceof NextResponse) return datos;
  try {
    await editarPerfil(sesion, datos);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return respuestaDeError(e);
  }
}
