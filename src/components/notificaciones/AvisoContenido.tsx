import {
  AlarmClock,
  AlertTriangle,
  Boxes,
  CheckCheck,
  CircleCheck,
  Inbox,
  MessageSquare,
  StickyNote,
  Tag,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { haceCuanto } from "@/lib/fechas";
import type { Notificacion, TipoNotificacion } from "@/types/notificacion";

export const ICONO_AVISO: Record<TipoNotificacion, LucideIcon> = {
  listo: CircleCheck,
  entendido: CheckCheck,
  entrada: Inbox,
  comentario: MessageSquare,
  devolucion: Undo2,
  agotado: AlertTriangle,
  recordatorio: AlarmClock,
  caja: Boxes,
  precio: Tag,
  nota: StickyNote,
};

export const ETIQUETA_AVISO: Record<TipoNotificacion, string> = {
  listo: "Listos para entregar",
  entendido: "Comentarios entendidos",
  entrada: "Entradas",
  comentario: "Comentarios",
  devolucion: "Devoluciones",
  agotado: "Agotados",
  recordatorio: "Recordatorios",
  caja: "Cajas en bodega",
  precio: "Precios nuevos",
  nota: "Notas del mostrador",
};

/** Ícono, título, detalle, hace cuánto y el punto de "sin leer" (campanita y pestaña). */
export function AvisoContenido({ n }: { n: Notificacion }) {
  const Icono = ICONO_AVISO[n.tipo];
  return (
    <>
      <Icono
        className={cn(
          "mt-0.5 size-4 shrink-0",
          n.tipo === "agotado"
            ? "text-stock-low-text"
            : n.tipo === "recordatorio"
              ? "text-gold-600"
              : "text-navy-900",
        )}
      />
      <span className="min-w-0 flex-1">
        <span
          className={cn("block text-body", n.leida ? "text-ink" : "font-semibold text-ink-strong")}
        >
          {n.titulo}
        </span>
        {n.detalle && (
          <span className="block text-small break-words text-ink-muted">{n.detalle}</span>
        )}
        <span className="block text-small text-ink-muted">{haceCuanto(n.fecha)}</span>
      </span>
      {!n.leida && (
        <span aria-label="Sin leer" className="mt-1.5 size-2 shrink-0 rounded-full bg-gold-500" />
      )}
    </>
  );
}
