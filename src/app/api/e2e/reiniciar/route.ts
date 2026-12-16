import { NextResponse } from "next/server";
import { reiniciarIntentos } from "@/lib/auth/rate-limit";
import { rutasDePruebaActivas } from "@/lib/datos/fuente";
import { reiniciarAlmacen } from "@/lib/mocks/store";

/**
 * Solo para las pruebas end-to-end: vuelve los datos de prueba a su estado inicial antes de
 * cada prueba. Existe únicamente cuando el servidor arranca con E2E=1 (lo hace
 * playwright.config.ts) y se usan los datos de prueba; en cualquier otro caso responde 404
 * como si no existiera.
 */
export async function POST() {
  if (!rutasDePruebaActivas()) return new NextResponse(null, { status: 404 });
  reiniciarAlmacen();
  reiniciarIntentos();
  return NextResponse.json({ ok: true });
}
