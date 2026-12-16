"use client";

import { useState } from "react";
import { useErrorApi } from "@/hooks/useErrorApi";
import { ErrorApi } from "@/lib/http";

export type Errores = Record<string, string | undefined>;

interface Esquema<T> {
  safeParse: (
    v: unknown,
  ) =>
    | { success: true; data: T }
    | { success: false; error: { issues: { path: PropertyKey[]; message: string }[] } };
}

/**
 * Lo común de los formularios de usuarios y perfil: validar con el esquema, mostrar el primer
 * error de cada campo, guardar y mostrar el mensaje del servidor si algo no se pudo.
 */
export function useFormulario() {
  const manejarError = useErrorApi();
  const [errores, setErrores] = useState<Errores>({});
  const [guardando, setGuardando] = useState(false);

  const limpiar = (campo: string) =>
    setErrores((e) => ({ ...e, [campo]: undefined, general: undefined }));

  /**
   * Devuelve true si se guardó. `claveDe` dice en qué campo va cada error (por defecto, el
   * primero del camino: "nombre"; el precio usa "precio.monto").
   */
  async function enviar<T>(
    esquema: Esquema<T>,
    datos: unknown,
    guardar: (validos: T) => Promise<unknown>,
    claveDe: (camino: PropertyKey[]) => string = (c) => String(c[0]),
  ): Promise<boolean> {
    const r = esquema.safeParse(datos);
    if (!r.success) {
      const nuevos: Errores = {};
      for (const i of r.error.issues) nuevos[claveDe(i.path)] ??= i.message;
      setErrores(nuevos);
      return false;
    }
    setGuardando(true);
    try {
      await guardar(r.data);
      return true;
    } catch (err) {
      if (err instanceof ErrorApi && [400, 409].includes(err.status))
        setErrores({ general: err.message });
      else manejarError(err);
      return false;
    } finally {
      setGuardando(false);
    }
  }

  return { errores, setErrores, limpiar, guardando, enviar };
}

/** Mensaje del servidor debajo del formulario o en el pie de la ventana. */
export function ErrorGeneral({ mensaje, className }: { mensaje?: string; className?: string }) {
  if (!mensaje) return null;
  return (
    <p role="alert" className={`text-small text-stock-out ${className ?? ""}`}>
      {mensaje}
    </p>
  );
}
