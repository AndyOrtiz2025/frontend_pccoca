import { NextResponse } from "next/server";
import { agregarGasto } from "@/lib/api-reportes";
import { exigirSesion, leerJson, respuestaDeError } from "@/lib/auth/respuestas";
import { gastoSchema } from "@/schemas/reporte.schema";

/** "+ Agregar gasto" en el reporte del mes (Paola u Oscar). */
export async function POST(request: Request) {
  const sesion = await exigirSesion(["paola", "oscar"]);
  if (sesion instanceof NextResponse) return sesion;
  const datos = await leerJson(request, gastoSchema);
  if (datos instanceof NextResponse) return datos;
  try {
    await agregarGasto(sesion.rol, datos);
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (e) {
    return respuestaDeError(e);
  }
}
