import { NextResponse } from "next/server";
import { crearProducto, obtenerTodosParaVenta } from "@/lib/api";
import { exigirSesion, respuestaDeError } from "@/lib/auth/respuestas";
import { leerFormularioProducto } from "@/lib/formulario-producto";
import { ProductoParecidoError } from "@/lib/errores";

/**
 * Catálogo para vender (solo el Empleado): sin costo ni stock exacto. La pantalla de venta lo
 * vuelve a pedir para que aparezcan los productos que Paola u Oscar agregaron mientras tanto.
 */
export async function GET() {
  const sesion = await exigirSesion(["empleado"]);
  if (sesion instanceof NextResponse) return sesion;
  try {
    return NextResponse.json({ productos: await obtenerTodosParaVenta() });
  } catch (e) {
    return respuestaDeError(e);
  }
}

/** Nuevo producto (Paola: Librería y Varios; Oscar: Tecnología). Multipart con foto opcional. */
export async function POST(request: Request) {
  const sesion = await exigirSesion(["paola", "oscar"]);
  if (sesion instanceof NextResponse) return sesion;
  const form = await leerFormularioProducto(request);
  if (!form.ok) return NextResponse.json({ error: form.error }, { status: form.status });
  try {
    const producto = await crearProducto(
      sesion.rol,
      form.datos,
      form.foto ?? undefined,
      new URL(request.url).searchParams.get("confirmado") === "1",
    );
    return NextResponse.json({ id: producto.id }, { status: 201 });
  } catch (e) {
    // Nombre igual o parecido: se avisa con la lista para que confirmen si es otro producto.
    if (e instanceof ProductoParecidoError) {
      return NextResponse.json({ error: e.message, parecidos: e.parecidos }, { status: 409 });
    }
    return respuestaDeError(e);
  }
}
