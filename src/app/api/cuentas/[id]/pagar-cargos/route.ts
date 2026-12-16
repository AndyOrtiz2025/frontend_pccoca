import { NextResponse, type NextRequest } from "next/server";
import { pagarCargos } from "@/lib/api";
import { exigirSesion, respuestaDeError } from "@/lib/auth/respuestas";
import { leerClave, sinRepetir } from "@/lib/idempotencia";
import { pagarCargosSchema } from "@/schemas/pendiente.schema";

/** "Vamos a pagar esto": paga los cargos seleccionados. */
export async function POST(
  request: NextRequest,
  ctx: RouteContext<"/api/cuentas/[id]/pagar-cargos">,
) {
  const sesion = await exigirSesion(["empleado"]);
  if (sesion instanceof NextResponse) return sesion;
  const datos = pagarCargosSchema.safeParse(await request.json().catch(() => null));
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
  try {
    const { id } = await ctx.params;
    return NextResponse.json(
      await sinRepetir(
        { operacion: `pago:${sesion.usuario}`, clave, datos: { id, ...datos.data } },
        () => pagarCargos(id, datos.data.cargoIds, datos.data.nota, sesion.nombre),
      ),
      {
        status: 201,
      },
    );
  } catch (e) {
    return respuestaDeError(e);
  }
}
