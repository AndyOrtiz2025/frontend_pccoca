"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, LoaderCircle, Save } from "lucide-react";
import { Button, Card, Field, Input, useToast } from "@/components/ui";
import { pedirApi, postApi } from "@/lib/http";
import { formatearTelefono } from "@/lib/reglas/clientes";
import { cambiarContrasenaSchema, perfilSchema } from "@/schemas/usuario.schema";
import type { UsuarioVista } from "@/types/usuario";
import { CampoContrasena, REGLAS_CONTRASENA } from "./CampoContrasena";
import { ErrorGeneral, useFormulario } from "./useFormulario";

/** Mi perfil (Paola y Oscar): datos y cambiar contraseña pidiendo la actual. */
export function MiPerfil({ perfil }: { perfil: UsuarioVista }) {
  return (
    <div className="grid max-w-4xl gap-4 lg:grid-cols-2">
      <Datos perfil={perfil} />
      <CambiarContrasena />
    </div>
  );
}

function Datos({ perfil }: { perfil: UsuarioVista }) {
  const router = useRouter();
  const toast = useToast();
  const { errores, limpiar, guardando, enviar } = useFormulario();
  const [nombre, setNombre] = useState(perfil.nombre);
  const [correo, setCorreo] = useState(perfil.correo ?? "");
  const [telefono, setTelefono] = useState(perfil.telefono ?? "");

  async function guardar(e: FormEvent) {
    e.preventDefault();
    const ok = await enviar(perfilSchema, { nombre, correo, telefono }, (d) =>
      pedirApi("PATCH", "/api/perfil", d),
    );
    if (!ok) return;
    toast("Datos guardados", "success");
    router.refresh();
  }

  return (
    <Card className="p-5">
      <h3 className="text-body font-semibold text-ink-strong">Mis datos</h3>
      <p className="text-small text-ink-muted">
        Usuario: <span className="font-mono">{perfil.usuario}</span>
      </p>
      <form onSubmit={guardar} noValidate className="mt-4 flex flex-col gap-4">
        <Field label="Nombre" error={errores.nombre}>
          {(id, d) => (
            <Input
              id={id}
              aria-describedby={d}
              maxLength={60}
              value={nombre}
              onChange={(e) => {
                setNombre(e.target.value);
                limpiar("nombre");
              }}
            />
          )}
        </Field>
        <Field
          label="Correo"
          error={errores.correo}
          hint="Aquí llega el enlace si olvidas tu contraseña"
        >
          {(id, d) => (
            <Input
              id={id}
              aria-describedby={d}
              type="email"
              autoComplete="email"
              maxLength={120}
              value={correo}
              onChange={(e) => {
                setCorreo(e.target.value);
                limpiar("correo");
              }}
            />
          )}
        </Field>
        <Field label="Teléfono (opcional)" error={errores.telefono}>
          {(id, d) => (
            <Input
              id={id}
              aria-describedby={d}
              inputMode="numeric"
              maxLength={9}
              value={telefono}
              onChange={(e) => {
                setTelefono(formatearTelefono(e.target.value));
                limpiar("telefono");
              }}
            />
          )}
        </Field>
        <ErrorGeneral mensaje={errores.general} />
        <Button type="submit" className="self-end" disabled={guardando}>
          {guardando ? <LoaderCircle className="animate-spin" /> : <Save />}
          Guardar datos
        </Button>
      </form>
    </Card>
  );
}

function CambiarContrasena() {
  const toast = useToast();
  const { errores, limpiar, guardando, enviar } = useFormulario();
  const [actual, setActual] = useState("");
  const [nueva, setNueva] = useState("");
  const [confirmar, setConfirmar] = useState("");

  async function guardar(e: FormEvent) {
    e.preventDefault();
    const ok = await enviar(cambiarContrasenaSchema, { actual, nueva, confirmar }, (d) =>
      postApi("/api/perfil/contrasena", d),
    );
    if (!ok) return;
    toast("Contraseña cambiada", "success");
    setActual("");
    setNueva("");
    setConfirmar("");
  }

  return (
    <Card className="p-5" id="contrasena">
      <h3 className="text-body font-semibold text-ink-strong">Cambiar contraseña</h3>
      <p className="text-small text-ink-muted">
        Si tienes la sesión abierta en otro aparato, se cierra allá.
      </p>
      <form onSubmit={guardar} noValidate className="mt-4 flex flex-col gap-4">
        <CampoContrasena
          label="Contraseña actual"
          autoComplete="current-password"
          valor={actual}
          onChange={(v) => {
            setActual(v);
            limpiar("actual");
          }}
          error={errores.actual}
        />
        <CampoContrasena
          label="Nueva contraseña"
          valor={nueva}
          onChange={(v) => {
            setNueva(v);
            limpiar("nueva");
          }}
          error={errores.nueva}
          hint={REGLAS_CONTRASENA}
        />
        <CampoContrasena
          label="Confirmar contraseña"
          valor={confirmar}
          onChange={(v) => {
            setConfirmar(v);
            limpiar("confirmar");
          }}
          error={errores.confirmar}
        />
        <ErrorGeneral mensaje={errores.general} />
        <Button type="submit" className="self-end" disabled={guardando}>
          {guardando ? <LoaderCircle className="animate-spin" /> : <KeyRound />}
          Cambiar contraseña
        </Button>
      </form>
    </Card>
  );
}
