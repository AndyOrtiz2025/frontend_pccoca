"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  CircleCheck,
  Inbox,
  LoaderCircle,
  MessageSquare,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { Counter } from "@/components/ui";
import { cn } from "@/lib/cn";
import { haceCuanto } from "@/lib/fechas";
import { postApi } from "@/lib/http";
import type { Notificacion, TipoNotificacion } from "@/lib/notificaciones";

const ICONO: Record<TipoNotificacion, LucideIcon> = {
  listo: CircleCheck,
  entendido: CheckCheck,
  entrada: Inbox,
  comentario: MessageSquare,
  devolucion: Undo2,
  agotado: AlertTriangle,
};

/** Cada cuánto se revisan avisos nuevos sin recargar la página. */
const CADA_MS = 60_000;

/** Campanita de la barra superior: lista de avisos de este usuario. */
export function Campanita({ sinLeer }: { sinLeer: number }) {
  const router = useRouter();
  const ruta = usePathname();
  const [abierto, setAbierto] = useState(false);
  const [lista, setLista] = useState<Notificacion[] | null>(null);
  const caja = useRef<HTMLDivElement>(null);

  const [rutaAnterior, setRutaAnterior] = useState(ruta);
  if (ruta !== rutaAnterior) {
    setRutaAnterior(ruta);
    setAbierto(false);
  }

  // Cada minuto se vuelven a pedir los contadores (campanita y menú) sin recargar la página.
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, CADA_MS);
    return () => clearInterval(id);
  }, [router]);

  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => {
      if (!caja.current?.contains(e.target as Node)) setAbierto(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAbierto(false);
    document.addEventListener("mousedown", fuera);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", fuera);
      document.removeEventListener("keydown", esc);
    };
  }, [abierto]);

  async function cargar() {
    try {
      const res = await fetch("/api/notificaciones", { cache: "no-store" });
      const datos = (await res.json()) as { lista?: Notificacion[] };
      setLista(datos.lista ?? []);
    } catch {
      setLista([]);
    }
  }

  function alternar() {
    if (!abierto) {
      setLista(null);
      void cargar();
    }
    setAbierto((v) => !v);
  }

  async function marcar(cuerpo: { ids: string[] } | { todas: true }) {
    // Se marca en pantalla de una vez; el servidor lo guarda atrás.
    setLista(
      (l) =>
        l?.map((n) =>
          "todas" in cuerpo || cuerpo.ids.includes(n.id) ? { ...n, leida: true } : n,
        ) ?? null,
    );
    await postApi("/api/notificaciones/leidas", cuerpo).catch(() => undefined);
    router.refresh();
  }

  const hayNuevas = lista?.some((n) => !n.leida);

  return (
    <div ref={caja} className="relative">
      <button
        type="button"
        aria-label={`Notificaciones, ${sinLeer} sin leer`}
        aria-haspopup="dialog"
        aria-expanded={abierto}
        onClick={alternar}
        className="relative flex size-9 items-center justify-center rounded-sm text-ink-muted hover:bg-gray-100 hover:text-navy-900"
      >
        <Bell className="size-[18px]" />
        <Counter value={sinLeer} className="absolute top-0.5 right-0" />
      </button>

      {abierto && (
        <div
          role="dialog"
          aria-label="Notificaciones"
          className="absolute top-full right-0 z-40 mt-1.5 flex max-h-[70vh] w-[22rem] flex-col rounded-md border border-gray-200 bg-white shadow-md"
        >
          <div className="flex items-center justify-between gap-2 border-b border-gray-200 px-4 py-2.5">
            <p className="text-body font-semibold text-ink-strong">Notificaciones</p>
            {hayNuevas && (
              <button
                type="button"
                onClick={() => marcar({ todas: true })}
                className="text-small font-semibold text-navy-900 hover:underline"
              >
                Marcar todo como leído
              </button>
            )}
          </div>
          {lista === null ? (
            <p className="flex items-center gap-2 px-4 py-6 text-body text-ink-muted">
              <LoaderCircle className="size-4 animate-spin" /> Cargando…
            </p>
          ) : lista.length === 0 ? (
            <p className="px-4 py-8 text-center text-body text-ink-muted">
              No tienes avisos por ahora.
            </p>
          ) : (
            <ul aria-label="Lista de notificaciones" className="overflow-y-auto">
              {lista.map((n) => {
                const Icono = ICONO[n.tipo];
                const contenido = (
                  <>
                    <Icono
                      className={cn(
                        "mt-0.5 size-4 shrink-0",
                        n.tipo === "agotado" ? "text-stock-low-text" : "text-navy-900",
                      )}
                    />
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          "block text-body",
                          n.leida ? "text-ink" : "font-semibold text-ink-strong",
                        )}
                      >
                        {n.titulo}
                      </span>
                      {n.detalle && (
                        <span className="block text-small break-words text-ink-muted">
                          {n.detalle}
                        </span>
                      )}
                      <span className="block text-small text-ink-muted">{haceCuanto(n.fecha)}</span>
                    </span>
                    {!n.leida && (
                      <span
                        aria-label="Sin leer"
                        className="mt-1.5 size-2 shrink-0 rounded-full bg-gold-500"
                      />
                    )}
                  </>
                );
                const clases = cn(
                  "flex w-full items-start gap-3 border-b border-gray-100 px-4 py-2.5 text-left hover:bg-gray-100",
                  !n.leida && "bg-gold-50/60",
                );
                return (
                  <li key={n.id}>
                    {n.href ? (
                      <Link
                        href={n.href}
                        className={clases}
                        onClick={() => {
                          setAbierto(false);
                          if (!n.leida) void marcar({ ids: [n.id] });
                        }}
                      >
                        {contenido}
                      </Link>
                    ) : (
                      <button
                        type="button"
                        className={clases}
                        onClick={() => !n.leida && marcar({ ids: [n.id] })}
                      >
                        {contenido}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
