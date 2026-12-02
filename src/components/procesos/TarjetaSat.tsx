"use client";

import { useState, type FormEvent } from "react";
import { CreditCard, Download, LoaderCircle, Save, Trash2 } from "lucide-react";
import { Alert, Button, Field, Input, useToast } from "@/components/ui";
import { useGuardar } from "@/hooks/useGuardar";
import { descargarArchivo } from "@/lib/compartir";
import { formatFechaHora } from "@/lib/fechas";
import { pedirApi } from "@/lib/http";
import { crearPdfTarjetaSat, nombreArchivoTarjeta } from "@/lib/tarjeta-sat-pdf";
import { tarjetaSatSchema } from "@/schemas/proceso.schema";
import type { TarjetaSat, TramiteEnProceso } from "@/types/proceso";

/** Genera y descarga el PDF de la tarjeta (Paola y el mostrador). */
export function BotonDescargarTarjeta({
  tarjeta,
  variante = "outline",
  className,
}: {
  tarjeta: TarjetaSat;
  variante?: "outline" | "primary";
  className?: string;
}) {
  const toast = useToast();
  const [generando, setGenerando] = useState(false);
  async function descargar() {
    setGenerando(true);
    try {
      descargarArchivo(await crearPdfTarjetaSat(tarjeta), nombreArchivoTarjeta(tarjeta));
    } catch {
      toast("No se pudo crear la tarjeta. Intenta otra vez.", "danger");
    } finally {
      setGenerando(false);
    }
  }
  return (
    <Button variant={variante} onClick={descargar} disabled={generando} className={className}>
      {generando ? <LoaderCircle className="animate-spin" /> : <Download />}
      Descargar tarjeta SAT
    </Button>
  );
}

type Campos = "nombre" | "nit" | "contrasenaAgencia" | "correo" | "contrasenaCorreo";

const CAMPOS: { k: Campos; label: string; placeholder: string }[] = [
  { k: "nombre", label: "Nombre completo", placeholder: "Ej. Andy Ronaldo Ramírez Ortíz" },
  { k: "nit", label: "NIT", placeholder: "Ej. 1234567-8" },
  { k: "contrasenaAgencia", label: "Contraseña de Agencia Virtual", placeholder: "" },
  { k: "correo", label: "Correo", placeholder: "Ej. nombre@gmail.com" },
  { k: "contrasenaCorreo", label: "Contraseña del correo", placeholder: "" },
];

/**
 * Tarjeta SAT de un trámite que la lleva (Recuperación de agencia virtual, de contraseña…):
 * Paola llena los datos, la descarga para imprimir y el mostrador la ve al entregar.
 */
export function TarjetaSatAdmin({
  proceso: p,
  onCambio,
}: {
  proceso: TramiteEnProceso;
  onCambio: () => void;
}) {
  const toast = useToast();
  const t = p.tarjetaSat;
  const [datos, setDatos] = useState<Record<Campos, string>>({
    nombre: t?.nombre ?? p.cliente.nombre,
    nit: t?.nit ?? "",
    contrasenaAgencia: t?.contrasenaAgencia ?? "",
    correo: t?.correo ?? "",
    contrasenaCorreo: t?.contrasenaCorreo ?? "",
  });
  const [errores, setErrores] = useState<Partial<Record<Campos, string>>>({});
  const { guardando, error, guardar } = useGuardar();
  const api = `/api/procesos/${encodeURIComponent(p.id)}/tarjeta`;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const r = tarjetaSatSchema.safeParse(datos);
    if (!r.success) {
      const nuevos: Partial<Record<Campos, string>> = {};
      for (const i of r.error.issues) nuevos[i.path[0] as Campos] ??= i.message;
      return setErrores(nuevos);
    }
    if (!(await guardar(() => pedirApi("POST", api, r.data)))) return;
    toast("Tarjeta guardada: ya la puedes descargar", "success");
    onCambio();
  }

  async function borrar() {
    if (!(await guardar(() => pedirApi("DELETE", api)))) return;
    toast("Se borraron los datos de la tarjeta", "success");
    onCambio();
  }

  return (
    <section className="border-t border-gray-200 px-5 py-4">
      <h3 className="mb-1 flex items-center gap-1.5 text-small font-semibold text-ink-strong">
        <CreditCard className="size-4 text-navy-700" /> Tarjeta SAT
      </h3>
      <p className="mb-3 text-small text-ink-muted">
        {t
          ? `La llenó ${t.por} el ${formatFechaHora(t.fecha)}, y el mostrador la descarga al entregar.`
          : "Llénala al terminar el trámite: se descarga para imprimir y se le entrega al cliente."}
      </p>
      {!t && p.estado === "listo" && (
        <Alert tone="warning" className="mb-3">
          Ya está listo para entregar y falta llenar la tarjeta.
        </Alert>
      )}
      <form onSubmit={enviar} noValidate className="flex flex-col gap-2.5">
        {CAMPOS.map((c) => (
          <Field key={c.k} label={c.label} error={errores[c.k]}>
            {(id, d) => (
              <Input
                id={id}
                aria-describedby={d}
                autoComplete="off"
                spellCheck={false}
                placeholder={c.placeholder}
                value={datos[c.k]}
                onChange={(e) => {
                  setDatos((x) => ({ ...x, [c.k]: e.target.value }));
                  setErrores((x) => ({ ...x, [c.k]: undefined }));
                }}
                className={c.k.startsWith("contrasena") || c.k === "nit" ? "font-mono" : undefined}
              />
            )}
          </Field>
        ))}
        {error && (
          <p role="alert" className="text-small text-stock-out">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          {t && (
            <Button variant="secondary" onClick={borrar} disabled={guardando} className="mr-auto">
              <Trash2 /> Borrar datos
            </Button>
          )}
          {t && <BotonDescargarTarjeta tarjeta={t} />}
          <Button type="submit" disabled={guardando}>
            {guardando ? <LoaderCircle className="animate-spin" /> : <Save />}
            {t ? "Guardar cambios" : "Guardar tarjeta"}
          </Button>
        </div>
      </form>
    </section>
  );
}
