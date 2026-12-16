import { NextResponse } from "next/server";
import { cuadrarCaja } from "@/lib/api-caja";
import { exigirSesion, leerJson, respuestaDeError } from "@/lib/auth/respuestas";
import { cuadreSchema, diaSchema } from "@/schemas/caja.schema";

type Ctx = RouteContext<"/api/caja/dias/[dia]/cuadre">;

/** Guarda (o corrige) el cuadre del día. Solo Paola. */
export async function POST(request: Request, ctx: Ctx) {
  const sesion = await exigirSesion(["paola"]);
  if (sesion instanceof NextResponse) return sesion;
  const dia = diaSchema.safeParse((await ctx.params).dia);
  if (!dia.success) return NextResponse.json({ error: "Fecha no válida" }, { status: 400 });
  const datos = await leerJson(request, cuadreSchema);
  if (datos instanceof NextResponse) return datos;
  try {
    return NextResponse.json(await cuadrarCaja(sesion.rol, sesion.nombre, dia.data, datos));
  } catch (e) {
    return respuestaDeError(e);
  }
}
