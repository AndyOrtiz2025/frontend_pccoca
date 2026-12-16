import { NextResponse } from "next/server";
import {
  hechoRecordatorio,
  posponerRecordatorio,
  terminarRecordatorio,
} from "@/lib/api-recordatorios";
import { exigirSesion, leerJson, respuestaDeError } from "@/lib/auth/respuestas";
import { posponerSchema } from "@/schemas/recordatorio.schema";

type Ctx = RouteContext<"/api/recordatorios/[id]/[accion]">;

/** Los botones del recordatorio: "hecho", "posponer" (Recordarme después) y "terminar". */
export async function POST(request: Request, ctx: Ctx) {
  const sesion = await exigirSesion(["paola", "oscar"]);
  if (sesion instanceof NextResponse) return sesion;
  const { id, accion } = await ctx.params;
  try {
    if (accion === "hecho")
      return NextResponse.json({ recordatorio: await hechoRecordatorio(sesion.rol, id) });
    if (accion === "terminar") {
      await terminarRecordatorio(sesion.rol, id);
      return NextResponse.json({ ok: true });
    }
    if (accion !== "posponer") return NextResponse.json({ error: "No existe" }, { status: 404 });
    const datos = await leerJson(request, posponerSchema);
    if (datos instanceof NextResponse) return datos;
    return NextResponse.json({ recordatorio: await posponerRecordatorio(sesion.rol, id, datos) });
  } catch (e) {
    return respuestaDeError(e);
  }
}
