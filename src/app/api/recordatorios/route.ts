import { NextResponse } from "next/server";
import { crearRecordatorio } from "@/lib/api-recordatorios";
import { exigirSesion, leerJson, respuestaDeError } from "@/lib/auth/respuestas";
import { recordatorioSchema } from "@/schemas/recordatorio.schema";

/** Nuevo recordatorio (Paola u Oscar, cada quien los suyos). */
export async function POST(request: Request) {
  const sesion = await exigirSesion(["paola", "oscar"]);
  if (sesion instanceof NextResponse) return sesion;
  const datos = await leerJson(request, recordatorioSchema);
  if (datos instanceof NextResponse) return datos;
  try {
    return NextResponse.json({ recordatorio: await crearRecordatorio(sesion.rol, datos) });
  } catch (e) {
    return respuestaDeError(e);
  }
}
