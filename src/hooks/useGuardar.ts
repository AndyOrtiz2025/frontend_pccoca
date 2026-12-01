"use client";

import { useState } from "react";
import { useErrorApi } from "@/hooks/useErrorApi";
import { ErrorApi } from "@/lib/http";

/**
 * Guardar desde una ventana chica: mientras guarda, deshabilita el botón; si el servidor dice
 * que no (400/409), deja su mensaje en `error` para mostrarlo ahí; lo demás, con el aviso común.
 */
export function useGuardar() {
  const manejarError = useErrorApi();
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function guardar(accion: () => Promise<unknown>): Promise<boolean> {
    setGuardando(true);
    setError(null);
    try {
      await accion();
      return true;
    } catch (err) {
      if (err instanceof ErrorApi && (err.status === 400 || err.status === 409)) {
        setError(err.message);
      } else manejarError(err);
      return false;
    } finally {
      setGuardando(false);
    }
  }

  return { guardando, error, setError, guardar };
}
