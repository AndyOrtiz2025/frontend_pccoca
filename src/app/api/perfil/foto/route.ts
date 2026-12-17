import { NextResponse } from "next/server";
import { cambiarMiFoto, quitarMiFoto } from "@/lib/api-usuarios";
import { MAX_BYTES_FOTO } from "@/lib/archivos";
import { exigirSesion, respuestaDeError } from "@/lib/auth/respuestas";

/** Paola u Oscar ponen o cambian su foto de perfil (multipart, campo `foto`). */
export async function POST(request: Request) {
  const sesion = await exigirSesion(["paola", "oscar"]);
  if (sesion instanceof NextResponse) return sesion;
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES_FOTO + 64 * 1024) {
    return NextResponse.json({ error: "La foto pesa más de 2 MB" }, { status: 413 });
  }
  let archivo: FormDataEntryValue | null;
  try {
    archivo = (await request.formData()).get("foto");
  } catch {
    return NextResponse.json({ error: "Formulario inválido" }, { status: 400 });
  }
  if (!(archivo instanceof File) || archivo.size === 0) {
    return NextResponse.json({ error: "Elige una foto" }, { status: 400 });
  }
  if (archivo.size > MAX_BYTES_FOTO) {
    return NextResponse.json({ error: "La foto pesa más de 2 MB" }, { status: 413 });
  }
  try {
    const perfil = await cambiarMiFoto(sesion, new Uint8Array(await archivo.arrayBuffer()));
    return NextResponse.json({ fotoUrl: perfil.fotoUrl ?? null });
  } catch (e) {
    return respuestaDeError(e);
  }
}

/** Quitar mi foto: vuelve a la inicial del nombre. */
export async function DELETE() {
  const sesion = await exigirSesion(["paola", "oscar"]);
  if (sesion instanceof NextResponse) return sesion;
  try {
    await quitarMiFoto(sesion);
    return NextResponse.json({ fotoUrl: null });
  } catch (e) {
    return respuestaDeError(e);
  }
}
