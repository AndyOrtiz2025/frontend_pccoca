import { NextResponse } from "next/server";
import { connection } from "next/server";
import { ultimoEnlace } from "@/lib/auth/enlaces-prueba";
import { rutasDePruebaActivas } from "@/lib/datos/fuente";

/** Solo pruebas E2E: el último enlace de "Olvidé mi contraseña" (en vez de abrir el correo). */
export async function GET() {
  // Se responde en cada petición (si no, Next la guardaría como página fija al compilar).
  await connection();
  if (!rutasDePruebaActivas()) return new NextResponse(null, { status: 404 });
  return NextResponse.json({ enlace: ultimoEnlace() });
}
