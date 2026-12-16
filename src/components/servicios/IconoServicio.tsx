import {
  AppWindow,
  Cctv,
  Cpu,
  HardDrive,
  KeyRound,
  Laptop,
  MonitorCog,
  Printer,
  Router,
  ShieldCheck,
  Smartphone,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { IconoServicioNombre } from "@/types/servicio";

/** Íconos permitidos para las tarjetas de servicios (el nombre se guarda en ServicioTecnico.icono). */
export const ICONOS: Record<IconoServicioNombre, LucideIcon> = {
  wrench: Wrench,
  cctv: Cctv,
  "monitor-cog": MonitorCog,
  "app-window": AppWindow,
  "hard-drive": HardDrive,
  "key-round": KeyRound,
  printer: Printer,
  router: Router,
  smartphone: Smartphone,
  laptop: Laptop,
  cpu: Cpu,
  "shield-check": ShieldCheck,
};

export function IconoServicio({ nombre, className }: { nombre?: string; className?: string }) {
  const Icono = (nombre && ICONOS[nombre as IconoServicioNombre]) || Wrench;
  return <Icono aria-hidden className={className} strokeWidth={1.5} />;
}
