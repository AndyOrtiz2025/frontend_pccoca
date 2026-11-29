"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, LoaderCircle, Mail, Phone, Save, ShieldCheck, UserRound } from "lucide-react";
import { Button, Card, Field, Input, useToast } from "@/components/ui";
import { PERFILES } from "@/lib/auth/roles";
import { pedirApi, postApi } from "@/lib/http";
import { formatearTelefono } from "@/lib/reglas/clientes";
import { cambiarContrasenaSchema, perfilSchema } from "@/schemas/usuario.schema";
import type { UsuarioVista } from "@/types/usuario";
import { CampoContrasena, REGLAS_CONTRASENA } from "./CampoContrasena";
import { ErrorGeneral, useFormulario } from "./useFormulario";

/** Mi perfil (Paola y Oscar): encabezado, datos y cambiar contraseña, uno debajo del otro. */
export function MiPerfil({ perfil }: { perfil: UsuarioVista }) {
  const iniciales = perfil.nombre
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <section
        aria-label="Mi cuenta"
        className="flex flex-wrap items-center gap-5 rounded-lg bg-grad-hero p-6 text-white"
      >
        <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-gold-500 text-h1 font-semibold text-navy-900 shadow-md">
          {iniciales}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-h1 font-semibold">{perfil.nombre}</h2>
          <p className="text-body text-navy-300">
            {PERFILES[perfil.rol].cargo} · usuario{" "}
            <span className="font-mono">{perfil.usuario}</span>
          </p>
          <div className="mt-3 flex flex-wrap gap-2 text-small">
            {perfil.correo && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1">
                <Mail className="size-3.5" /> {perfil.correo}
              </span>
            )}
            {perfil.telefono && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1">
                <Phone className="size-3.5" /> {perfil.telefono}
              </span>
            )}
          </div>
        </div>
      </section>
      <Datos perfil={perfil} />
      <CambiarContrasena />
    </div>
  );
}

/** Cuadro con encabezado de color, contenido y pie con el botón. */
function Seccion({
  icono,
  titulo,
  detalle,
  pie,
  onSubmit,
  children,
  id,
}: {
  icono: ReactNode;
  titulo: string;
  detalle: string;
  pie: ReactNode;
  onSubmit: (e: FormEvent) => void;
  children: ReactNode;
  id?: string;
}) {
  return (
    <Card className="overflow-hidden" id={id}>
      <form onSubmit={onSubmit} noValidate aria-label={titulo}>
        <div className="flex items-center gap-3 border-b border-gray-200 bg-gold-50 px-6 py-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-navy-900 text-gold-500 [&_svg]:size-5">
            {icono}
          </span>
          <div>
            <h3 className="text-body font-semibold text-ink-strong">{titulo}</h3>
            <p className="text-small text-ink-muted">{detalle}</p>
          </div>
        </div>
        <div className="flex flex-col gap-4 px-6 py-5">{children}</div>
        <div className="flex items-center justify-end gap-3 border-t border-gray-200 bg-gray-100 px-6 py-3">
          {pie}
        </div>
      </form>
    </Card>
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
    <Seccion
      icono={<UserRound />}
      titulo="Mis datos"
      detalle="Tu nombre y cómo contactarte"
      onSubmit={guardar}
      pie={
        <>
          <ErrorGeneral mensaje={errores.general} className="mr-auto" />
          <Button type="submit" disabled={guardando}>
            {guardando ? <LoaderCircle className="animate-spin" /> : <Save />}
            Guardar datos
          </Button>
        </>
      }
    >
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
      <div className="grid gap-4 sm:grid-cols-2">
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
      </div>
    </Seccion>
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
    <Seccion
      id="contrasena"
      icono={<KeyRound />}
      titulo="Cambiar contraseña"
      detalle="Si tienes la sesión abierta en otro aparato, se cierra allá"
      onSubmit={guardar}
      pie={
        <>
          <ErrorGeneral mensaje={errores.general} className="mr-auto" />
          <Button type="submit" disabled={guardando}>
            {guardando ? <LoaderCircle className="animate-spin" /> : <KeyRound />}
            Cambiar contraseña
          </Button>
        </>
      }
    >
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
      <div className="grid gap-4 sm:grid-cols-2">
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
      </div>
      <p className="flex items-start gap-2 rounded-md border border-gold-200 bg-gold-50 px-3 py-2 text-small text-ink">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-navy-900" />
        Tu contraseña se guarda cifrada: nadie más la puede ver, ni Oscar ni Paola.
      </p>
    </Seccion>
  );
}
