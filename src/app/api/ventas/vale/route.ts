import { NextResponse } from "next/server";
import { revisarVale } from "@/lib/api";
import { exigirSesion, leerJson, respuestaDeError } from "@/lib/auth/respuestas";
import { revisarValeSchema } from "@/schemas/venta.schema";

/**
 * Revisar un vale de descuento antes de confirmar la venta. Responde solo si se puede y el nuevo
 * total: nunca el costo ni la ganancia (el empleado no los ve).
 */
export async function POST(request: Request) {
  const sesion = await exigirSesion(["empleado"]);
  if (sesion instanceof NextResponse) return sesion;
  const datos = await leerJson(request, revisarValeSchema);
  if (datos instanceof NextResponse) return datos;
  try {
    return NextResponse.json(await revisarVale(datos.lineas, datos.monto));
  } catch (e) {
    return respuestaDeError(e);
  }
}
