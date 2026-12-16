import { ipDeLaCabecera } from "@/lib/auth/ip";
import { NextResponse, type NextRequest } from "next/server";
import { solicitarRestablecer } from "@/lib/api-usuarios";
import { guardarUltimoEnlace } from "@/lib/auth/enlaces-prueba";
import { estaBloqueado, registrarFallo } from "@/lib/auth/rate-limit";
import { respuestaDeError } from "@/lib/auth/respuestas";
import { usarMocks } from "@/lib/datos/fuente";
import { recuperarSchema } from "@/schemas/auth.schema";

/** Mensaje igual exista o no el correo: así nadie averigua qué correos están registrados. */
const MENSAJE_GENERICO = "Si el correo es válido, te enviamos un mensaje para continuar.";
/** Enlaces que se pueden pedir cada 15 minutos: 3 por correo y 10 por red (Paola y Oscar comparten la del negocio). */
const MAX_POR_CORREO = 3;
const MAX_POR_RED = 10;

/**
 * "Olvidé mi contraseña" (Paola y Oscar). Equivale a POST /api/v1/auth/password/forgot del backend.
 */
export async function POST(request: NextRequest) {
  const datos = recuperarSchema.safeParse(await request.json().catch(() => null));
  if (!datos.success) {
    return NextResponse.json({ error: "Escribe un correo válido" }, { status: 400 });
  }
  if (!usarMocks()) {
    // El backend cuenta los pedidos (por correo y por la IP que le reenviamos) y manda el correo.
    try {
      await solicitarRestablecer(datos.data.correo);
      return NextResponse.json({ mensaje: MENSAJE_GENERICO });
    } catch (e) {
      return respuestaDeError(e);
    }
  }

  const ip = ipDeLaCabecera(request.headers.get("x-forwarded-for")) ?? "local";
  const claves = [`olvido-ip:${ip}`, `olvido-correo:${datos.data.correo.toLowerCase()}`];
  const ahora = Date.now();
  if (
    estaBloqueado([claves[0]!], ahora, MAX_POR_RED) ||
    estaBloqueado([claves[1]!], ahora, MAX_POR_CORREO)
  ) {
    return NextResponse.json(
      { error: "Ya pediste varios enlaces. Espera 15 minutos e intenta de nuevo." },
      { status: 429 },
    );
  }
  registrarFallo(claves);

  // Datos de prueba: no hay correo, el enlace se muestra en la terminal.
  const token = await solicitarRestablecer(datos.data.correo);
  if (token) {
    // Sin saltos de línea: el origen viene de la petición y no debe poder inventar renglones en el log.
    const origen = request.nextUrl.origin.replaceAll(/[\r\n]/g, "");
    const enlace = `${origen}/restablecer?token=${encodeURIComponent(token)}`;
    // Sin backend no hay correo: el enlace se muestra en la terminal de `npm run dev`.
    if (process.env.NODE_ENV !== "production") {
      console.info(
        `\n[PC Coca] Enlace para crear nueva contraseña (vence en 30 min):\n${enlace}\n`,
      );
    }
    guardarUltimoEnlace(enlace);
  }
  return NextResponse.json({ mensaje: MENSAJE_GENERICO });
}
