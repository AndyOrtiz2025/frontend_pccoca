import { NextResponse } from "next/server";
import { z } from "zod";
import { abrirPaqueteProducto } from "@/lib/api";
import { exigirSesion, leerJson, respuestaDeError } from "@/lib/auth/respuestas";

const abrirSchema = z
  .object({
    cantidad: z
      .number()
      .int("La cantidad debe ser entera")
      .positive("La cantidad debe ser mayor a 0")
      .max(1000, "Revisa la cantidad")
      .default(1),
  })
  .default({ cantidad: 1 });

/** "Abrir cajas" (sección 11.5): Empleado, Paola y Oscar. Sin cuerpo abre 1. */
export async function POST(
  request: Request,
  ctx: RouteContext<"/api/productos/[id]/abrir-paquete">,
) {
  const sesion = await exigirSesion();
  if (sesion instanceof NextResponse) return sesion;
  const { id } = await ctx.params;
  const hayCuerpo = Number(request.headers.get("content-length") ?? 0) > 0;
  const datos = hayCuerpo ? await leerJson(request, abrirSchema) : { cantidad: 1 };
  if (datos instanceof NextResponse) return datos;
  try {
    return NextResponse.json({
      producto: await abrirPaqueteProducto(id, sesion.nombre, datos.cantidad, sesion.rol),
    });
  } catch (e) {
    return respuestaDeError(e);
  }
}
