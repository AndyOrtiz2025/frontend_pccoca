import { NextResponse, type NextRequest } from "next/server";
import { crearEntradaTramite } from "@/lib/api";
import { archivosDelFormulario, exigirSesion, respuestaDeError } from "@/lib/auth/respuestas";
import { entradaTramiteSchema } from "@/schemas/entrada.schema";
import { type ArchivoEntrante } from "@/lib/archivos";

/**
 * El Empleado registra lo que antes mandaba por WhatsApp a Paola.
 * Llega como multipart/form-data: "datos" (JSON) + "archivos" (hasta 5, de 5 MB cada uno).
 */
export async function POST(request: NextRequest) {
  const sesion = await exigirSesion(["empleado"]);
  if (sesion instanceof NextResponse) return sesion;

  let crudo: unknown = null;
  let archivos: ArchivoEntrante[] = [];
  const tipo = request.headers.get("content-type") ?? "";

  if (tipo.includes("multipart/form-data")) {
    const form = await request.formData().catch(() => null);
    if (!form) return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
    try {
      crudo = JSON.parse(String(form.get("datos") ?? "null"));
    } catch {
      crudo = null;
    }
    const leidos = await archivosDelFormulario(form, "por entrada");
    if (leidos instanceof NextResponse) return leidos;
    archivos = leidos;
  } else {
    crudo = await request.json().catch(() => null);
  }

  const datos = entradaTramiteSchema.safeParse(crudo);
  if (!datos.success) {
    return NextResponse.json(
      { error: datos.error.issues[0]?.message ?? "Datos inválidos" },
      { status: 400 },
    );
  }

  try {
    const entrada = await crearEntradaTramite(datos.data, sesion.nombre, archivos);
    return NextResponse.json({ entrada }, { status: 201 });
  } catch (e) {
    return respuestaDeError(e);
  }
}
