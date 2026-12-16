"use client";

import { useEffect } from "react";
import { SALIR } from "@/lib/auth/roles";

/** Como mucho un aviso por minuto. */
export const AVISO_CADA_MS = 60_000;

/**
 * Avisa al servidor que una persona está usando el sistema (clic, toque o tecla), como mucho una
 * vez por minuto. Así la sesión del mostrador se cierra a los 60 minutos SIN USO, aunque la
 * pantalla siga abierta actualizándose sola (la campanita, Pendientes): esas lecturas no cuentan.
 *
 * Si el servidor responde que la sesión ya terminó (401), se vuelve a elegir perfil.
 */
export function AvisoActividad() {
  useEffect(() => {
    let ultimoAviso = 0;
    let enviando = false;

    const avisar = () => {
      const ahora = Date.now();
      if (enviando || ahora - ultimoAviso < AVISO_CADA_MS) return;
      ultimoAviso = ahora;
      enviando = true;
      fetch("/api/auth/actividad", { method: "POST" })
        .then((res) => {
          if (res.status === 401) window.location.assign(SALIR);
        })
        .catch(() => {
          // Sin internet: se vuelve a intentar con el siguiente clic.
          ultimoAviso = 0;
        })
        .finally(() => {
          enviando = false;
        });
    };

    window.addEventListener("pointerdown", avisar, { passive: true });
    window.addEventListener("keydown", avisar);
    return () => {
      window.removeEventListener("pointerdown", avisar);
      window.removeEventListener("keydown", avisar);
    };
  }, []);

  return null;
}
