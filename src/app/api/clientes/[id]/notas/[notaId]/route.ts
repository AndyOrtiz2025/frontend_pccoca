import { NextResponse } from "next/server";
import { editarNotaCliente, quitarNotaCliente } from "@/lib/api-clientes";
import { exigirSesion, leerJson, respuestaDeError } from "@/lib/auth/respuestas";
import { notaClienteSchema } from "@/schemas/cliente.schema";

type Ctx = RouteContext<"/api/clientes/[id]/notas/[notaId]">;

/** Corregir una nota del cliente (queda "editada"). */
export async function PATCH(request: Request, ctx: Ctx) {
  const sesion = await exigirSesion(["paola"]);
  if (sesion instanceof NextResponse) return sesion;
  const datos = await leerJson(request, notaClienteSchema);
  if (datos instanceof NextResponse) return datos;
  const { id, notaId } = await ctx.params;
  try {
    await editarNotaCliente(sesion.rol, id, notaId, datos.texto);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return respuestaDeError(e);
  }
}

export async function DELETE(_request: Request, ctx: Ctx) {
  const sesion = await exigirSesion(["paola"]);
  if (sesion instanceof NextResponse) return sesion;
  const { id, notaId } = await ctx.params;
  try {
    await quitarNotaCliente(sesion.rol, id, notaId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return respuestaDeError(e);
  }
}
