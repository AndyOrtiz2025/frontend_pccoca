import { NextResponse } from "next/server";
import { recibirPedido } from "@/lib/api";
import { exigirSesion, respuestaDeError } from "@/lib/auth/respuestas";
import { leerClave, sinRepetir } from "@/lib/idempotencia";
import { recibirPedidoSchema } from "@/schemas/pedido.schema";

/**
 * Revisar paquete: registra lo que vino como compra y marca lo que ya no se pide. Con la misma
 * clave (doble clic) se registra una sola vez.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/pedidos/[id]/recibir">) {
  const sesion = await exigirSesion(["paola", "oscar"]);
  if (sesion instanceof NextResponse) return sesion;
  const datos = recibirPedidoSchema.safeParse(await request.json().catch(() => null));
  if (!datos.success) {
    return NextResponse.json(
      { error: datos.error.issues[0]?.message ?? "Datos inválidos" },
      { status: 400 },
    );
  }
  const clave = leerClave(request);
  if (clave === null) {
    return NextResponse.json({ error: "La clave de la operación no es válida" }, { status: 400 });
  }
  const { id } = await ctx.params;
  try {
    return NextResponse.json(
      await sinRepetir(
        { operacion: `recibir:${sesion.usuario}:${id}`, clave, datos: datos.data },
        () => recibirPedido(sesion.rol, id, datos.data, sesion.nombre),
      ),
    );
  } catch (e) {
    return respuestaDeError(e);
  }
}
