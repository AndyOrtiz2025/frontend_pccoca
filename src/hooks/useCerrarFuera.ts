"use client";

import { useEffect, type RefObject } from "react";

/** Cierra un menú o panel abierto al hacer clic fuera de él o al presionar Escape. */
export function useCerrarFuera(
  abierto: boolean,
  caja: RefObject<HTMLElement | null>,
  cerrar: () => void,
) {
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => {
      if (!caja.current?.contains(e.target as Node)) cerrar();
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && cerrar();
    document.addEventListener("mousedown", fuera);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", fuera);
      document.removeEventListener("keydown", esc);
    };
  }, [abierto, caja, cerrar]);
}
