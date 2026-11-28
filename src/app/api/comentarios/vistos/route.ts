import { NextResponse } from "next/server";
import { marcarComentariosVistos } from "@/lib/api-comentarios";
import { exigirSesion, respuestaDeError } from "@/lib/auth/respuestas";

/** Paola u Oscar abrieron su bandeja: lo nuevo queda "Visto". */
export async function POST() {
  const sesion = await exigirSesion(["paola", "oscar"]);
  if (sesion instanceof NextResponse) return sesion;
  try {
    const marcados = await marcarComentariosVistos(sesion.rol);
    return NextResponse.json({ marcados });
  } catch (e) {
    return respuestaDeError(e);
  }
}
