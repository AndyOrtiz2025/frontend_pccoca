import { NextResponse } from "next/server";
import { crearServicio } from "@/lib/api-servicios";
import { exigirSesion, leerJson, respuestaDeError } from "@/lib/auth/respuestas";
import { servicioSchema } from "@/schemas/servicio.schema";

/** Nuevo servicio técnico en el catálogo (solo Oscar). */
export async function POST(request: Request) {
  const sesion = await exigirSesion(["oscar"]);
  if (sesion instanceof NextResponse) return sesion;
  const datos = await leerJson(request, servicioSchema);
  if (datos instanceof NextResponse) return datos;
  try {
    const s = await crearServicio(sesion.rol, datos);
    return NextResponse.json({ id: s.id }, { status: 201 });
  } catch (e) {
    return respuestaDeError(e);
  }
}
