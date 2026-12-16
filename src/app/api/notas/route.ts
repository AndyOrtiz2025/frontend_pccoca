import { NextResponse } from "next/server";
import { crearNota } from "@/lib/api-comentarios";
import { exigirSesion, leerJson, respuestaDeError } from "@/lib/auth/respuestas";
import { notaPersonalSchema } from "@/schemas/comentario.schema";

/** Nueva nota del block de notas (Paola u Oscar, cada quien la suya). */
export async function POST(request: Request) {
  const sesion = await exigirSesion(["paola", "oscar"]);
  if (sesion instanceof NextResponse) return sesion;
  const datos = await leerJson(request, notaPersonalSchema);
  if (datos instanceof NextResponse) return datos;
  try {
    const n = await crearNota(sesion.rol, datos);
    return NextResponse.json({ id: n.id }, { status: 201 });
  } catch (e) {
    return respuestaDeError(e);
  }
}
