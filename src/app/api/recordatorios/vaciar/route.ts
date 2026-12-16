import { NextResponse } from "next/server";
import { vaciarRecordatoriosTerminados } from "@/lib/api-recordatorios";
import { exigirSesion, respuestaDeError } from "@/lib/auth/respuestas";

/** "Vaciar terminados": quita de una vez todos los terminados (los activos no se tocan). */
export async function POST() {
  const sesion = await exigirSesion(["paola", "oscar"]);
  if (sesion instanceof NextResponse) return sesion;
  try {
    return NextResponse.json({ quitados: await vaciarRecordatoriosTerminados(sesion.rol) });
  } catch (e) {
    return respuestaDeError(e);
  }
}
