import { NextResponse } from "next/server";
import { crearTramitePaola } from "@/lib/api-caja";
import { exigirSesion, leerJson, respuestaDeError } from "@/lib/auth/respuestas";
import { tramitePaolaSchema } from "@/schemas/caja.schema";

/** Trámite que Paola hizo por su cuenta (sin pasar por el mostrador). Solo Paola. */
export async function POST(request: Request) {
  const sesion = await exigirSesion(["paola"]);
  if (sesion instanceof NextResponse) return sesion;
  const datos = await leerJson(request, tramitePaolaSchema);
  if (datos instanceof NextResponse) return datos;
  try {
    return NextResponse.json(await crearTramitePaola(sesion.rol, sesion.nombre, datos), {
      status: 201,
    });
  } catch (e) {
    return respuestaDeError(e);
  }
}
