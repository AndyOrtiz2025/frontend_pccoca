"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, Trash2 } from "lucide-react";
import {
  Button,
  Card,
  Checkbox,
  Confirmar,
  Pagination,
  Select,
  Tabs,
  useToast,
  ENCABEZADO_PESTANAS,
} from "@/components/ui";
import { useErrorApi } from "@/hooks/useErrorApi";
import { cn } from "@/lib/cn";
import { formatFechaHora } from "@/lib/fechas";
import { pedirApi, postApi } from "@/lib/http";
import type { Notificacion, TipoNotificacion } from "@/lib/notificaciones";
import { AvisoContenido, ETIQUETA_AVISO } from "./AvisoContenido";

const POR_PAGINA = 20;

type Pestana = "todas" | "sin-leer";

/**
 * Pestaña de Notificaciones (Paola y Oscar): todas las vigentes, no solo las de la campanita.
 * Se pueden filtrar, marcar como leídas y eliminar. Las leídas se borran solas a los 15 días y
 * las no leídas al mes.
 */
export function PaginaNotificaciones({
  notificaciones,
  diasLeidas,
  diasNoLeidas,
}: {
  notificaciones: Notificacion[];
  diasLeidas: number;
  diasNoLeidas: number;
}) {
  const router = useRouter();
  const toast = useToast();
  const manejarError = useErrorApi();
  const [pestana, setPestana] = useState<Pestana>("todas");
  const [tipo, setTipo] = useState<"" | TipoNotificacion>("");
  const [pagina, setPagina] = useState(1);
  const [elegidas, setElegidas] = useState<Set<string>>(new Set());
  const [borrar, setBorrar] = useState<{ ids: string[] } | { leidas: true } | null>(null);

  const sinLeer = notificaciones.filter((n) => !n.leida).length;
  const leidas = notificaciones.length - sinLeer;
  const tipos = [...new Set(notificaciones.map((n) => n.tipo))];
  const filtradas = notificaciones.filter(
    (n) => (pestana === "todas" || !n.leida) && (!tipo || n.tipo === tipo),
  );
  const paginas = Math.max(1, Math.ceil(filtradas.length / POR_PAGINA));
  const actual = Math.min(pagina, paginas);
  const visibles = filtradas.slice((actual - 1) * POR_PAGINA, actual * POR_PAGINA);
  // Solo cuentan las elegidas que siguen en la lista (tras eliminar o filtrar).
  const seleccion = filtradas.filter((n) => elegidas.has(n.id)).map((n) => n.id);
  const todasMarcadas = visibles.length > 0 && visibles.every((n) => elegidas.has(n.id));

  function filtrar(cambio: () => void) {
    cambio();
    setPagina(1);
    setElegidas(new Set());
  }

  function alternar(id: string, si: boolean) {
    setElegidas((prev) => {
      const nuevo = new Set(prev);
      if (si) nuevo.add(id);
      else nuevo.delete(id);
      return nuevo;
    });
  }

  async function marcar(cuerpo: { ids: string[] } | { todas: true }, aviso?: string) {
    try {
      await postApi("/api/notificaciones/leidas", cuerpo);
      if (aviso) toast(aviso, "success");
      setElegidas(new Set());
      router.refresh();
    } catch (e) {
      manejarError(e);
    }
  }

  async function eliminar() {
    if (!borrar) return;
    try {
      const { eliminadas } = await pedirApi<{ eliminadas: number }>(
        "DELETE",
        "/api/notificaciones",
        borrar,
      );
      toast(
        eliminadas === 1
          ? "Se eliminó 1 notificación"
          : `Se eliminaron ${eliminadas} notificaciones`,
        "success",
      );
      setBorrar(null);
      setElegidas(new Set());
      router.refresh();
    } catch (e) {
      manejarError(e);
    }
  }

  const cuantasBorrar = borrar ? ("leidas" in borrar ? leidas : borrar.ids.length) : 0;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-body text-ink-muted">
        Todos tus avisos en un solo lugar. Las leídas se borran solas a los {diasLeidas} días y las
        no leídas al mes ({diasNoLeidas} días).
      </p>
      <Card className="min-w-0">
        <div
          className={cn(
            "flex flex-wrap items-end justify-between gap-3 px-4 pt-3",
            ENCABEZADO_PESTANAS,
          )}
        >
          <Tabs
            ariaLabel="Notificaciones"
            value={pestana}
            onChange={(v) => filtrar(() => setPestana(v))}
            items={[
              { value: "todas", label: "Todas", count: notificaciones.length },
              { value: "sin-leer", label: "Sin leer", count: sinLeer },
            ]}
          />
          <div className="flex flex-wrap items-center gap-2 pb-2">
            <Button
              variant="outline"
              size="sm"
              disabled={sinLeer === 0}
              onClick={() => marcar({ todas: true }, "Todas quedaron como leídas")}
            >
              <CheckCheck /> Marcar todas como leídas
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={leidas === 0}
              onClick={() => setBorrar({ leidas: true })}
            >
              <Trash2 /> Eliminar leídas
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t border-gray-200 px-4 py-3">
          <Select
            aria-label="Tipo de aviso"
            value={tipo}
            onChange={(e) => filtrar(() => setTipo(e.target.value as "" | TipoNotificacion))}
            className="w-56"
          >
            <option value="">Todos los tipos</option>
            {tipos.map((t) => (
              <option key={t} value={t}>
                {ETIQUETA_AVISO[t]}
              </option>
            ))}
          </Select>
          {visibles.length > 0 && (
            <Checkbox
              label="Elegir todas las de esta página"
              checked={todasMarcadas}
              onChange={(si) => visibles.forEach((n) => alternar(n.id, si))}
            />
          )}
          {seleccion.length > 0 && (
            <div className="ml-auto flex items-center gap-2">
              <span className="text-small text-ink-muted">
                {seleccion.length} {seleccion.length === 1 ? "elegida" : "elegidas"}
              </span>
              <Button size="sm" variant="outline" onClick={() => marcar({ ids: seleccion })}>
                <CheckCheck /> Marcar como leídas
              </Button>
              <Button size="sm" variant="danger" onClick={() => setBorrar({ ids: seleccion })}>
                <Trash2 /> Eliminar
              </Button>
            </div>
          )}
        </div>

        {visibles.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-5 pt-4 pb-10 text-center text-body text-ink-muted">
            <Bell className="size-6" />
            {pestana === "sin-leer" && !tipo
              ? "No tienes notificaciones sin leer."
              : "No hay notificaciones por aquí."}
          </div>
        ) : (
          <ul
            aria-label="Todas las notificaciones"
            className="divide-y divide-gray-200 border-t border-gray-200"
          >
            {visibles.map((n) => {
              const clases = "flex min-w-0 flex-1 items-start gap-3 text-left";
              const abrir = () => !n.leida && void marcar({ ids: [n.id] });
              return (
                <li
                  key={n.id}
                  className={cn("flex items-start gap-3 px-4 py-3", !n.leida && "bg-gold-50/60")}
                >
                  <Checkbox
                    label={`Elegir: ${n.titulo}`}
                    ocultarTexto
                    checked={elegidas.has(n.id)}
                    onChange={(si) => alternar(n.id, si)}
                    className="mt-0.5"
                  />
                  {n.href ? (
                    <Link href={n.href} className={clases} onClick={abrir}>
                      <AvisoContenido n={n} />
                    </Link>
                  ) : (
                    <button type="button" className={clases} onClick={abrir}>
                      <AvisoContenido n={n} />
                    </button>
                  )}
                  <span className="hidden shrink-0 text-small text-ink-muted tabular md:block">
                    {formatFechaHora(n.fecha)}
                  </span>
                  <span className="flex shrink-0 gap-1">
                    {!n.leida && (
                      <Button
                        variant="icon"
                        aria-label={`Marcar como leída: ${n.titulo}`}
                        title="Marcar como leída"
                        onClick={() => marcar({ ids: [n.id] })}
                      >
                        <CheckCheck />
                      </Button>
                    )}
                    <Button
                      variant="icon"
                      aria-label={`Eliminar: ${n.titulo}`}
                      title="Eliminar"
                      onClick={() => setBorrar({ ids: [n.id] })}
                    >
                      <Trash2 />
                    </Button>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        {filtradas.length > POR_PAGINA && (
          <Pagination
            page={actual}
            pageSize={POR_PAGINA}
            total={filtradas.length}
            onChange={setPagina}
            className="border-t border-gray-200 px-4 py-3"
          />
        )}
      </Card>

      {borrar && (
        <Confirmar
          titulo={cuantasBorrar === 1 ? "¿Eliminar la notificación?" : "¿Eliminar notificaciones?"}
          textoConfirmar="Sí, eliminar"
          peligro
          onConfirmar={eliminar}
          onCancelar={() => setBorrar(null)}
        >
          {"leidas" in borrar
            ? `Se eliminarán las ${leidas} notificaciones leídas.`
            : cuantasBorrar === 1
              ? "Se eliminará esta notificación."
              : `Se eliminarán ${cuantasBorrar} notificaciones.`}{" "}
          Ya no vuelven a salir.
        </Confirmar>
      )}
    </div>
  );
}
