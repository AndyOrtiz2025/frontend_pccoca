"use client";

import { useState } from "react";
import { LoaderCircle, Upload } from "lucide-react";
import { Button, ListaArchivos, SubirArchivos, useToast } from "@/components/ui";
import { useGuardar } from "@/hooks/useGuardar";
import { pedirApi, postApi } from "@/lib/http";
import type { EnProceso } from "@/types/proceso";

/**
 * Archivos para entregar al cliente: Paola (trámites) u Oscar (servicios) suben lo que
 * trabajaron y el mostrador los descarga para imprimirlos o enviarlos al entregar.
 */
export function ArchivosEntrega({
  proceso: p,
  editable,
  onCambio,
}: {
  proceso: EnProceso;
  /** Paola u Oscar: pueden subir y quitar. El mostrador solo descarga. */
  editable: boolean;
  onCambio: () => void;
}) {
  const toast = useToast();
  const [nuevos, setNuevos] = useState<File[]>([]);
  const { guardando, error, guardar } = useGuardar();
  const lista = p.archivosEntrega ?? [];
  const api = `/api/procesos/${encodeURIComponent(p.id)}/archivos`;

  if (!editable && lista.length === 0) return null;

  async function subir() {
    const form = new FormData();
    for (const a of nuevos) form.append("archivos", a);
    if (!(await guardar(() => postApi(api, form)))) return;
    toast(
      nuevos.length === 1 ? "Archivo guardado" : `${nuevos.length} archivos guardados`,
      "success",
    );
    setNuevos([]);
    onCambio();
  }

  async function quitar(id: string) {
    if (!(await guardar(() => pedirApi("DELETE", `${api}/${encodeURIComponent(id)}`)))) return;
    toast("Se quitó el archivo", "success");
    onCambio();
  }

  return (
    <section className="border-t border-gray-200 py-4">
      <h3 className="mb-1 px-5 text-small font-semibold text-ink-strong">Archivos para entregar</h3>
      <p className="mb-2 px-5 text-small text-ink-muted">
        {editable
          ? "Lo que trabajaste para el cliente: el mostrador los descarga al entregar."
          : `Los dejó ${p.responsable === "paola" ? "Paola" : "Oscar"}: descárgalos para entregarlos.`}
      </p>
      {lista.length > 0 && (
        <ListaArchivos
          archivos={lista}
          etiqueta="Archivos para entregar"
          onQuitar={editable ? (a) => void quitar(a.id) : undefined}
        />
      )}
      {editable && (
        <div className="flex flex-col gap-2 px-5 pt-3">
          <SubirArchivos archivos={nuevos} onChange={setNuevos} />
          {error && (
            <p role="alert" className="text-small text-stock-out">
              {error}
            </p>
          )}
          {nuevos.length > 0 && (
            <Button className="self-end" onClick={subir} disabled={guardando}>
              {guardando ? <LoaderCircle className="animate-spin" /> : <Upload />}
              Guardar {nuevos.length === 1 ? "archivo" : `${nuevos.length} archivos`}
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
