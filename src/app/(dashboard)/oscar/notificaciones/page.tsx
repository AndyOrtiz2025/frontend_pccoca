import type { Metadata } from "next";
import { NotificacionesDe } from "@/components/notificaciones/NotificacionesDe";

export const metadata: Metadata = { title: "Notificaciones" };

export default function Page() {
  return <NotificacionesDe rol="oscar" />;
}
