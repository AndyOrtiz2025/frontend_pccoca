import { redirect } from "next/navigation";
import { SALIR } from "@/lib/auth/roles";
import { obtenerPerfil } from "@/lib/api-usuarios";
import { obtenerSesion } from "@/lib/auth/server";
import { MiPerfil } from "./MiPerfil";

/** Página "Mi perfil" de Paola u Oscar (cada uno solo ve y edita el suyo). */
export async function PaginaPerfil() {
  const sesion = await obtenerSesion();
  if (!sesion) redirect(SALIR);
  return <MiPerfil perfil={await obtenerPerfil(sesion)} />;
}
