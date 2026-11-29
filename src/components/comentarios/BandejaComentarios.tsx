"use client";

import { cn } from "@/lib/cn";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCheck, MessageSquare } from "lucide-react";
import {
  Button,
  Card,
  Chip,
  SearchInput,
  Tabs,
  useToast,
  ENCABEZADO_PESTANAS,
} from "@/components/ui";
import { useErrorApi } from "@/hooks/useErrorApi";
import { formatFechaHora } from "@/lib/fechas";
import { postApi } from "@/lib/http";
import { normalizar } from "@/lib/reglas/busqueda";
import type { Comentario } from "@/types/comentario";

/** Pantalla 24: bandeja de comentarios de los empleados (Paola u Oscar, cada quien la suya). */
export function BandejaComentarios({ comentarios }: { comentarios: Comentario[] }) {
  const router = useRouter();
  const toast = useToast();
  const manejarError = useErrorApi();
  const [pestana, setPestana] = useState<"nuevos" | "entendidos">("nuevos");
  const [consulta, setConsulta] = useState("");
  const sinVer = comentarios.some((c) => !c.visto);
  // Los que llegaron sin ver siguen marcados como "Nuevo" mientras Paola u Oscar estén aquí.
  const [nuevosAlEntrar] = useState(
    () => new Set(comentarios.filter((c) => !c.visto).map((c) => c.id)),
  );

  // Abrir la bandeja deja lo nuevo como "Visto": baja el contador y el empleado lo ve en Enviados.
  useEffect(() => {
    if (!sinVer) return;
    postApi("/api/comentarios/vistos")
      .then(() => router.refresh())
      .catch(() => {});
  }, [sinVer, router]);

  const nuevos = comentarios.filter((c) => !c.entendido);
  const q = normalizar(consulta);
  const visibles = (pestana === "nuevos" ? nuevos : comentarios.filter((c) => c.entendido)).filter(
    (c) => !q || normalizar(`${c.de} ${c.mensaje}`).includes(q),
  );

  async function entendido(c: Comentario) {
    try {
      await postApi(`/api/comentarios/${encodeURIComponent(c.id)}/entendido`);
      toast(`Comentario de ${c.de} marcado como entendido`, "success");
      router.refresh();
    } catch (e) {
      manejarError(e);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-body text-ink-muted">
        Avisos y sugerencias que te mandan los empleados. Al marcarlos como entendidos, ellos lo ven
        en sus enviados.
      </p>
      <Card className="min-w-0">
        <div className={cn("px-4 pt-3", ENCABEZADO_PESTANAS)}>
          <Tabs
            ariaLabel="Comentarios"
            value={pestana}
            onChange={setPestana}
            items={[
              { value: "nuevos", label: "Por atender", count: nuevos.length },
              {
                value: "entendidos",
                label: "Entendidos",
                count: comentarios.length - nuevos.length,
              },
            ]}
          />
        </div>
        <div className="px-4 py-3">
          <SearchInput
            aria-label="Buscar comentario"
            placeholder="Buscar por empleado o mensaje"
            value={consulta}
            onChange={(e) => setConsulta(e.target.value)}
            className="w-80"
          />
        </div>
        {visibles.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-5 pt-4 pb-10 text-center text-body text-ink-muted">
            <MessageSquare className="size-6" />
            {pestana === "nuevos" && !q ? "No tienes comentarios por atender." : "Nada por aquí."}
          </div>
        ) : (
          <ul
            aria-label="Lista de comentarios"
            className="divide-y divide-gray-200 border-t border-gray-200"
          >
            {visibles.map((c) => (
              <li key={c.id} className="flex items-start gap-3 px-5 py-3.5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-navy-900 text-small font-semibold text-white">
                  {c.de[0]?.toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-ink-strong">{c.de}</span>
                    <span className="text-small text-ink-muted">{formatFechaHora(c.fecha)}</span>
                    {nuevosAlEntrar.has(c.id) && !c.entendido && (
                      <Chip tono="bg-gold-50 text-navy-900">Nuevo</Chip>
                    )}
                  </p>
                  <p className="mt-0.5 text-body whitespace-pre-line text-ink">{c.mensaje}</p>
                  {c.entendido && (
                    <p className="mt-1 text-small text-stock-ok-text">
                      Entendido el {formatFechaHora(c.entendido)}
                    </p>
                  )}
                </div>
                {!c.entendido && (
                  <Button size="sm" variant="outline" onClick={() => entendido(c)}>
                    <CheckCheck /> Entendido
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
