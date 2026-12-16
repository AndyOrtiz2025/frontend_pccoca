import { NextResponse } from "next/server";
import { editarProducto } from "@/lib/api";
import { exigirSesion, respuestaDeError } from "@/lib/auth/respuestas";
import { leerFormularioProducto } from "@/lib/formulario-producto";
import { ProductoParecidoError } from "@/lib/errores";

/** Editar producto: datos, precios y foto (el stock no se toca aquí). */
export async function PATCH(request: Request, ctx: RouteContext<"/api/productos/[id]">) {
  const sesion = await exigirSesion(["paola", "oscar"]);
  if (sesion instanceof NextResponse) return sesion;
  const form = await leerFormularioProducto(request);
  if (!form.ok) return NextResponse.json({ error: form.error }, { status: form.status });
  const { id } = await ctx.params;
  try {
    await editarProducto(
      sesion.rol,
      id,
      form.datos,
      form.foto,
      new URL(request.url).searchParams.get("confirmado") === "1",
    );
    return NextResponse.json({ ok: true });
  } catch (e) {
    // Nombre igual o parecido: se avisa con la lista para que confirmen si es otro producto.
    if (e instanceof ProductoParecidoError) {
      return NextResponse.json({ error: e.message, parecidos: e.parecidos }, { status: 409 });
    }
    return respuestaDeError(e);
  }
}
