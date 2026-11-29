"use client";

import { useRouter } from "next/navigation";
import { Pencil, Power, RotateCcw } from "lucide-react";
import { Button, useToast } from "@/components/ui";
import { useErrorApi } from "@/hooks/useErrorApi";
import { cn } from "@/lib/cn";
import { postApi } from "@/lib/http";

/**
 * Desactivar (ya no le sale al empleado) o reactivar algo del catálogo: trámites de Paola y
 * servicios técnicos de Oscar. `ruta` es la base: "/api/tramites" o "/api/servicios".
 */
export function useCambiarActivo(ruta: string) {
  const router = useRouter();
  const toast = useToast();
  const manejarError = useErrorApi();
  return async (item: { id: string; nombre: string }, activo: boolean) => {
    try {
      await postApi(`${ruta}/${encodeURIComponent(item.id)}/activo`, { activo });
      toast(
        activo
          ? `${item.nombre} está activo de nuevo`
          : `${item.nombre} ya no les sale a los empleados`,
        "success",
      );
      router.refresh();
    } catch (e) {
      manejarError(e);
    }
  };
}

/** Botones Editar y Desactivar / Reactivar de una tarjeta del catálogo. */
export function AccionesCatalogo({
  nombre,
  activo,
  onEditar,
  onActivo,
}: {
  nombre: string;
  activo: boolean;
  onEditar: () => void;
  onActivo: (activo: boolean) => void;
}) {
  return (
    <>
      <Button size="sm" variant="outline" aria-label={`Editar ${nombre}`} onClick={onEditar}>
        <Pencil /> Editar
      </Button>
      {activo ? (
        <Button
          size="sm"
          variant="outline"
          aria-label={`Desactivar ${nombre}`}
          onClick={() => onActivo(false)}
        >
          <Power /> Desactivar
        </Button>
      ) : (
        <Button
          size="sm"
          variant="outline"
          aria-label={`Reactivar ${nombre}`}
          onClick={() => onActivo(true)}
        >
          <RotateCcw /> Reactivar
        </Button>
      )}
    </>
  );
}

/** Filtro tipo píldora con su contador ("Sin precio 3"). */
export function FiltroPildora({
  activo,
  onCambio,
  texto,
  cuantos,
}: {
  activo: boolean;
  onCambio: () => void;
  texto: string;
  cuantos: number;
}) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      onClick={onCambio}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-small font-medium transition-colors",
        activo
          ? "border-gold-500 bg-gold-100 text-gold-text"
          : "border-gray-300 bg-white text-ink hover:bg-gray-100",
      )}
    >
      {texto}
      <span className="rounded-full bg-white/70 px-1.5 tabular">{cuantos}</span>
    </button>
  );
}
