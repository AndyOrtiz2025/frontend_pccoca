import { NextResponse } from "next/server";
import { sugerirUsuario } from "@/lib/api-usuarios";
import { exigirSesion } from "@/lib/auth/respuestas";

/** Usuario libre a partir del nombre ("Luis Pérez" → "luis" o "luis.p"). */
export async function GET(request: Request) {
  const sesion = await exigirSesion(["oscar"]);
  if (sesion instanceof NextResponse) return sesion;
  const nombre = (new URL(request.url).searchParams.get("nombre") ?? "").slice(0, 60);
  return NextResponse.json({ usuario: await sugerirUsuario(nombre) });
}
