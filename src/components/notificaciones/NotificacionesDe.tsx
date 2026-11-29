import "server-only";
import { connection } from "next/server";
import { obtenerSesion } from "@/lib/auth/server";
import { DIAS_LEIDAS, DIAS_NO_LEIDAS, todasLasNotificaciones } from "@/lib/notificaciones";
import { PaginaNotificaciones } from "./PaginaNotificaciones";

/** Pestaña de Notificaciones con los avisos vigentes de quien entró (Paola u Oscar). */
export async function NotificacionesDe({ rol }: { rol: "paola" | "oscar" }) {
  await connection();
  const sesion = await obtenerSesion();
  return (
    <PaginaNotificaciones
      notificaciones={sesion ? todasLasNotificaciones(rol, sesion.usuario) : []}
      diasLeidas={DIAS_LEIDAS}
      diasNoLeidas={DIAS_NO_LEIDAS}
    />
  );
}
