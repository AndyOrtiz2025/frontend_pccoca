"use client";

import { useEffect } from "react";
import { Alert, Button } from "@/components/ui";

/**
 * Lo que se ve cuando una pantalla no pudo cargar (el menú sigue disponible). Con el backend
 * conectado módulo por módulo, es lo normal en las partes que todavía no están conectadas.
 * En producción Next.js no deja ver el mensaje del servidor: por eso el texto es general.
 */
export function PantallaConError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto max-w-xl p-6">
      <Alert
        tone="warning"
        action={
          <Button variant="secondary" size="sm" onClick={() => retry()}>
            Intentar de nuevo
          </Button>
        }
      >
        No se pudo cargar esta pantalla. Si el sistema ya usa el backend, puede que esta parte
        todavía no esté conectada.
      </Alert>
    </div>
  );
}
