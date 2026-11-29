"use client";

import { useEffect, useState, type FormEvent } from "react";
import { LoaderCircle, Lock, RotateCw } from "lucide-react";
import { Alert, Button, Field, Input } from "@/components/ui";
import { recuperarSchema } from "@/schemas/auth.schema";
import { ocultarCorreo } from "@/lib/format";

/** Segundos de espera antes de poder reenviar (y el servidor deja 3 cada 15 minutos). */
export const ESPERA_REENVIO_SEG = 60;

/** "¿Olvidaste tu contraseña?" de Paola y Oscar: pedir el enlace y reenviarlo si no llegó. */
export function RecuperarForm() {
  const [correo, setCorreo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviadoA, setEnviadoA] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [reenviado, setReenviado] = useState(false);
  /** Desde cuándo se puede reenviar (hora real, aunque la pestaña quede en segundo plano). */
  const [reenviarDesde, setReenviarDesde] = useState(0);
  const [ahora, setAhora] = useState(0);
  const espera = Math.max(0, Math.ceil((reenviarDesde - ahora) / 1000));

  // Cuenta regresiva del botón "Reenviar enlace": se revisa cada segundo mientras falte.
  useEffect(() => {
    if (reenviarDesde === 0) return;
    const id = setInterval(() => {
      const t = Date.now();
      setAhora(t);
      if (t >= reenviarDesde) clearInterval(id);
    }, 1000);
    return () => clearInterval(id);
  }, [reenviarDesde]);

  async function pedirEnlace(esReenvio: boolean) {
    const datos = recuperarSchema.safeParse({ correo });
    if (!datos.success) {
      setError(datos.error.issues[0]?.message ?? "Escribe un correo válido");
      return;
    }
    setError(null);
    setEnviando(true);
    try {
      const res = await fetch("/api/auth/password/forgot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(datos.data),
      });
      if (!res.ok) {
        const cuerpo = (await res.json().catch(() => ({}))) as { error?: string };
        setError(cuerpo.error ?? "No se pudo enviar el enlace. Intenta de nuevo.");
        return;
      }
      setEnviadoA(ocultarCorreo(datos.data.correo));
      setReenviado(esReenvio);
      const t = Date.now();
      setAhora(t);
      setReenviarDesde(t + ESPERA_REENVIO_SEG * 1000);
    } catch {
      setError("Sin conexión con el servidor. Revisa tu internet.");
    } finally {
      setEnviando(false);
    }
  }

  function enviar(e: FormEvent) {
    e.preventDefault();
    void pedirEnlace(false);
  }

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      <div className="mt-4 flex flex-col items-center text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-gold-100 text-navy-900">
          <Lock className="size-5" />
        </span>
        <h1 className="mt-3 text-h2 font-semibold text-ink-strong">Recuperar contraseña</h1>
        <p className="mt-1 text-body text-ink-muted">
          Te enviaremos un enlace a tu correo para crear una nueva contraseña.
        </p>
      </div>

      <Field label="Correo electrónico" error={error ?? undefined}>
        {(id, desc) => (
          <Input
            id={id}
            type="email"
            autoComplete="email"
            value={correo}
            // Ya enviado: para otro correo, que recargue (así no se mezcla con el reenvío).
            readOnly={!!enviadoA}
            onChange={(e) => setCorreo(e.target.value)}
            invalid={!!error}
            aria-describedby={desc}
            className="h-9"
          />
        )}
      </Field>

      {!enviadoA ? (
        <Button type="submit" disabled={enviando} className="h-9 w-full">
          {enviando && <LoaderCircle className="animate-spin" />}
          Enviar enlace
        </Button>
      ) : (
        <>
          <Alert tone="success">
            {reenviado ? "Te enviamos un enlace nuevo. " : ""}Si el correo es válido, te enviamos un
            mensaje para continuar. Revisa {enviadoA} (el enlace vence en 30 minutos).
          </Alert>
          <div className="flex flex-col items-center gap-1.5 text-center">
            <p className="text-small text-ink-muted">
              ¿No te llegó? Revisa también la carpeta de spam.
            </p>
            <Button
              type="button"
              variant="outline"
              className="h-9 w-full"
              disabled={enviando || espera > 0}
              onClick={() => pedirEnlace(true)}
            >
              {enviando ? <LoaderCircle className="animate-spin" /> : <RotateCw />}
              {espera > 0 ? `Reenviar enlace en ${espera} s` : "Reenviar enlace"}
            </Button>
            <p className="text-small text-ink-muted">
              El enlace anterior deja de servir al pedir uno nuevo.
            </p>
          </div>
        </>
      )}
    </form>
  );
}
