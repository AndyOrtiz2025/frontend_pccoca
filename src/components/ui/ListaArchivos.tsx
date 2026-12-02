"use client";

import { Download, FileImage, FileText, Trash2 } from "lucide-react";
import { Button } from "./Button";
import { formatFecha } from "@/lib/fechas";
import type { ArchivoAdjunto } from "@/types/entrada";

/** "320 KB" o "1.4 MB". */
export function tamanoArchivo(bytes: number) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/**
 * Lista de archivos guardados: nombre, tamaño y fecha, con botón para descargar y, si se
 * puede, para quitar. Se descargan por /api/archivos/[id] (el servidor revisa el permiso).
 */
export function ListaArchivos({
  archivos,
  etiqueta,
  onQuitar,
}: {
  archivos: (ArchivoAdjunto & { subido?: string; por?: string })[];
  etiqueta: string;
  onQuitar?: (archivo: ArchivoAdjunto) => void;
}) {
  return (
    <ul aria-label={etiqueta} className="divide-y divide-gray-200 border-t border-gray-200">
      {archivos.map((a) => {
        const Icono = a.tipo === "application/pdf" ? FileText : FileImage;
        return (
          <li key={a.id} className="flex items-center gap-3 px-5 py-2.5">
            <Icono className="size-4 shrink-0 text-navy-900" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-body text-ink-strong">{a.nombre}</p>
              <p className="text-small text-ink-muted">
                {[tamanoArchivo(a.tamano), a.subido && formatFecha(a.subido), a.por]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <a
              href={`/api/archivos/${encodeURIComponent(a.id)}`}
              aria-label={`Descargar ${a.nombre}`}
              className="flex size-7 items-center justify-center rounded-sm border border-gray-300 bg-white text-ink-muted hover:text-navy-900"
            >
              <Download className="size-4" />
            </a>
            {onQuitar && (
              <Button
                variant="icon"
                size="sm"
                aria-label={`Quitar ${a.nombre}`}
                onClick={() => onQuitar(a)}
              >
                <Trash2 />
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
