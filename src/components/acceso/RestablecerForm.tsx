"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { CircleCheck, KeyRound, LoaderCircle } from "lucide-react";
import { Alert, Button, buttonClasses } from "@/components/ui";
import { CampoContrasena, REGLAS_CONTRASENA } from "@/components/usuarios/CampoContrasena";
import { restablecerSchema } from "@/schemas/usuario.schema";

type Errores = Record<string, string | undefined>;

/** Crear nueva contraseña desde el enlace del correo (Paola y Oscar). */
export function RestablecerForm({ token }: { token: string }) {
  const [nueva, setNueva] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [errores, setErrores] = useState<Errores>({});
  const [enviando, setEnviando] = useState(false);
  const [listo, setListo] = useState(false);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    const r = restablecerSchema.safeParse({ token, nueva, confirmar });
    if (!r.success) {
      const nuevos: Errores = {};
      for (const i of r.error.issues) nuevos[String(i.path[0])] ??= i.message;
      return setErrores(nuevos.token ? { general: nuevos.token } : nuevos);
    }
    setEnviando(true);
    try {
      const res = await fetch("/api/auth/password/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(r.data),
      });
      const cuerpo = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) return setErrores({ general: cuerpo.error ?? "No se pudo guardar" });
      setListo(true);
    } catch {
      setErrores({ general: "Sin conexión con el servidor. Revisa tu internet." });
    } finally {
      setEnviando(false);
    }
  }

  if (listo) {
    return (
      <div className="mt-4 flex flex-col items-center gap-3 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-stock-ok-bg text-stock-ok-text">
          <CircleCheck className="size-6" />
        </span>
        <h1 className="text-h2 font-semibold text-ink-strong">Contraseña guardada</h1>
        <p className="text-body text-ink-muted">Ya puedes entrar con tu nueva contraseña.</p>
        <Link href="/" className={`${buttonClasses("primary", "md")} w-full`}>
          Iniciar sesión
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={guardar} noValidate className="flex flex-col gap-4">
      <div className="mt-4 flex flex-col items-center text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-gold-100 text-navy-900">
          <KeyRound className="size-5" />
        </span>
        <h1 className="mt-3 text-h2 font-semibold text-ink-strong">Nueva contraseña</h1>
        <p className="mt-1 text-body text-ink-muted">Este enlace sirve una sola vez.</p>
      </div>
      <CampoContrasena
        label="Nueva contraseña"
        autoFocus
        valor={nueva}
        onChange={(v) => {
          setNueva(v);
          setErrores({});
        }}
        error={errores.nueva}
        hint={REGLAS_CONTRASENA}
      />
      <CampoContrasena
        label="Confirmar contraseña"
        valor={confirmar}
        onChange={(v) => {
          setConfirmar(v);
          setErrores({});
        }}
        error={errores.confirmar}
      />
      {errores.general && (
        <Alert tone="danger">
          {errores.general}{" "}
          <Link href="/recuperar" className="font-semibold underline">
            Pedir otro enlace
          </Link>
        </Alert>
      )}
      <Button type="submit" disabled={enviando} className="h-9 w-full">
        {enviando && <LoaderCircle className="animate-spin" />}
        Guardar contraseña
      </Button>
    </form>
  );
}
