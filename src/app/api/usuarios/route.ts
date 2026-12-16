import { NextResponse } from "next/server";
import { crearEmpleado } from "@/lib/api-usuarios";
import { exigirSesion, leerJson, respuestaDeError } from "@/lib/auth/respuestas";
import { crearEmpleadoSchema } from "@/schemas/usuario.schema";

/** Oscar crea un empleado con su contraseña (se guarda cifrada). */
export async function POST(request: Request) {
  const sesion = await exigirSesion(["oscar"]);
  if (sesion instanceof NextResponse) return sesion;
  const datos = await leerJson(request, crearEmpleadoSchema);
  if (datos instanceof NextResponse) return datos;
  try {
    const u = await crearEmpleado(sesion.rol, datos);
    return NextResponse.json({ usuario: u.usuario }, { status: 201 });
  } catch (e) {
    return respuestaDeError(e);
  }
}
