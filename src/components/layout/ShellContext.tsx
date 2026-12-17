"use client";

import { createContext, useContext } from "react";
import type { Rol } from "@/lib/auth/roles";
import type { Contadores } from "@/types/contadores";

export interface UsuarioShell {
  nombre: string;
  cargo: string;
  /** Usuario con el que entró (ej. "carlos"): para saber qué notas son suyas. */
  login?: string;
  /** Foto de perfil (Paola y Oscar). */
  fotoUrl?: string;
}

export interface ShellValue {
  rol: Rol;
  usuario: UsuarioShell;
  contadores: Contadores;
  abrirComentario: () => void;
  cerrarMenuMovil: () => void;
}

export const ShellContext = createContext<ShellValue | null>(null);

/** Lo mismo, o null fuera del panel (componentes que también se usan sueltos). */
export function useShellOpcional(): ShellValue | null {
  return useContext(ShellContext);
}

/** Datos compartidos del panel: rol, usuario, contadores y acciones globales. */
export function useShell(): ShellValue {
  const ctx = useContext(ShellContext);
  if (!ctx) throw new Error("useShell debe usarse dentro de <AppShell>");
  return ctx;
}
