import { NextResponse, type NextRequest } from "next/server";
import { registrarVenta } from "@/lib/api";
import { exigirSesion, respuestaDeError } from "@/lib/auth/respuestas";
import { leerClave, sinRepetir } from "@/lib/idempotencia";
import { ventaSchema } from "@/schemas/venta.schema";

/**
 * Confirmar carrito. Solo desde la vista Empleado (sección 9.1: Paola no vende desde su panel).
 * El cuerpo trae qué y cuánto (y el vale, si hay); los precios y el tope del vale los calcula
 * el servidor.
 */
export async function POST(request: NextRequest) {
  const sesion = await exigirSesion(["empleado"]);
  if (sesion instanceof NextResponse) return sesion;

  const datos = ventaSchema.safeParse(await request.json().catch(() => null));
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
    return NextResponse.json(
      await sinRepetir({ operacion: `venta:${sesion.usuario}`, clave, datos: datos.data }, () =>
        registrarVenta(
          datos.data.lineas,
          { usuario: sesion.usuario, nombre: sesion.nombre },
          new Date(),
          datos.data.vale,
        ),
      ),
    );
  } catch (e) {
    return respuestaDeError(e);
  }
}
