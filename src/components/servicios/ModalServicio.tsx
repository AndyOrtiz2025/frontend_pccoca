"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Plus, Save, X } from "lucide-react";
import { Button, Field, Input, Modal, Textarea, useToast } from "@/components/ui";
import { ErrorGeneral, useFormulario } from "@/hooks/useFormulario";
import type { ServicioAdmin } from "@/lib/api-servicios";
import { cn } from "@/lib/cn";
import { formatPrecio } from "@/lib/format";
import { pedirApi } from "@/lib/http";
import { precioDeServicio } from "@/lib/reglas/tramites";
import { servicioSchema } from "@/schemas/servicio.schema";
import { ICONOS_SERVICIO, type IconoServicioNombre } from "@/types/servicio";
import {
  CambiosPrecio,
  CamposPrecio,
  precioDelFormulario,
  valoresDePrecio,
} from "@/components/tramites/CamposPrecio";
import { IconoServicio } from "./IconoServicio";

const soloDinero = (v: string) => v.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");

interface OpcionForm {
  clave: number;
  nombre: string;
  precio: string;
}

/**
 * Nuevo / Editar servicio técnico (solo Oscar): nombre, descripción, ícono y precio fijo, por
 * rango o "según revisión". Si el servicio tiene opciones (ej. Office 6 meses / 1 año), cada una
 * lleva su precio y el empleado elige cuál al mandar la entrada.
 */
export function ModalServicio({
  servicio,
  onClose,
}: {
  servicio: ServicioAdmin | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const s = servicio;
  const [nombre, setNombre] = useState(s?.nombre ?? "");
  const [descripcion, setDescripcion] = useState(s?.descripcion ?? "");
  const [icono, setIcono] = useState<IconoServicioNombre>(
    (ICONOS_SERVICIO as readonly string[]).includes(s?.icono ?? "")
      ? (s!.icono as IconoServicioNombre)
      : "wrench",
  );
  const [precioForm, setPrecioForm] = useState(() => valoresDePrecio(s?.precio));
  const [opciones, setOpciones] = useState<OpcionForm[]>(
    () =>
      s?.opciones?.map((o, i) => ({ clave: i, nombre: o.nombre, precio: String(o.precio) })) ?? [],
  );
  const { errores, setErrores, guardando, enviar } = useFormulario();
  const conOpciones = opciones.length > 0;

  const datos = {
    nombre,
    descripcion,
    icono,
    precio: precioDelFormulario(precioForm),
    nota: precioForm.nota,
    opciones: opciones.map((o) => ({
      nombre: o.nombre,
      precio: o.precio.trim() === "" ? NaN : Number(o.precio),
    })),
  };
  const vistaOpciones = conOpciones
    ? servicioSchema.shape.opciones.safeParse(datos.opciones)
    : null;

  function cambiarOpcion(clave: number, cambio: Partial<OpcionForm>) {
    setOpciones((os) => os.map((o) => (o.clave === clave ? { ...o, ...cambio } : o)));
    setErrores({});
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    // Con opciones, el precio sale de ellas: el tipo del formulario no importa.
    const ok = await enviar(
      servicioSchema,
      conOpciones ? { ...datos, precio: { tipo: "pendiente" } } : datos,
      (validos) =>
        s
          ? pedirApi("PATCH", `/api/servicios/${encodeURIComponent(s.id)}`, validos)
          : pedirApi("POST", "/api/servicios", validos),
      (c) => (c[0] === "precio" ? `precio.${String(c[1] ?? "monto")}` : String(c[0])),
    );
    if (!ok) return;
    toast(s ? "Cambios guardados" : `${nombre.trim()} agregado al catálogo`, "success");
    onClose();
    router.refresh();
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={s ? "Editar servicio" : "Nuevo servicio"}
      subtitle={s ? s.nombre : "Se agrega al catálogo que ven los empleados"}
      size="lg"
      variante="destacado"
      footer={
        <>
          <ErrorGeneral mensaje={errores.general} className="mr-auto" />
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="form-servicio" disabled={guardando}>
            {guardando ? <LoaderCircle className="animate-spin" /> : <Save />}
            {s ? "Guardar cambios" : "Agregar servicio"}
          </Button>
        </>
      }
    >
      <form id="form-servicio" onSubmit={guardar} noValidate className="flex flex-col gap-5">
        <Field label="Nombre del servicio" error={errores.nombre}>
          {(id, d) => (
            <Input
              id={id}
              aria-describedby={d}
              autoFocus={!s}
              maxLength={100}
              placeholder="Ej. Limpieza de laptop"
              value={nombre}
              invalid={!!errores.nombre}
              onChange={(e) => {
                setNombre(e.target.value);
                setErrores({});
              }}
            />
          )}
        </Field>
        <Field label="Descripción (opcional)" error={errores.descripcion}>
          {(id, d) => (
            <Textarea
              id={id}
              aria-describedby={d}
              rows={2}
              maxLength={300}
              placeholder="Qué incluye. Si lo dejas vacío, al empleado le sale “Oscar revisa el equipo y dice cuánto cobrar”."
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
            />
          )}
        </Field>

        <section className="flex flex-col gap-2">
          <h3 className="text-small font-semibold text-ink-strong">Ícono de la tarjeta</h3>
          <div role="radiogroup" aria-label="Ícono" className="flex flex-wrap gap-2">
            {ICONOS_SERVICIO.map((nombreIcono) => (
              <button
                key={nombreIcono}
                type="button"
                role="radio"
                aria-checked={icono === nombreIcono}
                aria-label={nombreIcono}
                onClick={() => setIcono(nombreIcono)}
                className={cn(
                  "flex size-10 items-center justify-center rounded-full border transition-colors",
                  icono === nombreIcono
                    ? "border-gold-500 bg-gold-100 text-navy-900"
                    : "border-gray-200 bg-white text-ink-muted hover:border-navy-300",
                )}
              >
                <IconoServicio nombre={nombreIcono} className="size-5" />
              </button>
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-3">
          {conOpciones ? (
            <>
              <h3 className="text-small font-semibold text-ink-strong">
                Opciones con precio{" "}
                <span className="font-normal text-ink-muted">
                  (el empleado elige una al mandar la entrada)
                </span>
              </h3>
              <ul className="flex flex-col gap-2">
                {opciones.map((o, i) => (
                  <li key={o.clave} className="grid grid-cols-[1fr_140px_auto] items-center gap-2">
                    <Input
                      aria-label={`Opción ${i + 1}`}
                      maxLength={40}
                      placeholder="Ej. 1 año"
                      value={o.nombre}
                      onChange={(e) => cambiarOpcion(o.clave, { nombre: e.target.value })}
                    />
                    <div className="relative">
                      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-body text-ink-muted">
                        Q
                      </span>
                      <Input
                        aria-label={`Precio de la opción ${i + 1}`}
                        inputMode="decimal"
                        placeholder="0.00"
                        className="pl-7 tabular"
                        value={o.precio}
                        onChange={(e) =>
                          cambiarOpcion(o.clave, { precio: soloDinero(e.target.value) })
                        }
                      />
                    </div>
                    <Button
                      variant="icon"
                      size="sm"
                      aria-label={`Quitar opción ${i + 1}`}
                      onClick={() => setOpciones((os) => os.filter((x) => x.clave !== o.clave))}
                    >
                      <X />
                    </Button>
                  </li>
                ))}
              </ul>
              {errores.opciones && (
                <p role="alert" className="text-small text-stock-out">
                  {errores.opciones}
                </p>
              )}
              {vistaOpciones?.success && (
                <p className="rounded-md bg-gray-100 px-3 py-2 text-small text-ink">
                  Así lo verá el empleado:{" "}
                  <strong className="text-ink-strong">
                    {formatPrecio(
                      precioDeServicio({
                        precio: { tipo: "pendiente" },
                        opciones: vistaOpciones.data,
                      }),
                    )}
                  </strong>{" "}
                  según la opción
                </p>
              )}
            </>
          ) : (
            <CamposPrecio
              valores={precioForm}
              onCambio={(v) => {
                setPrecioForm((p) => ({ ...p, ...v }));
                setErrores({});
              }}
              errores={errores}
              textoPendiente="Según revisión"
              vistaPendiente="Según revisión"
              explicacionPendiente="Al empleado le sale “Según revisión”: tú dices cuánto cobrar al ver el equipo."
              ejemploNota="Ej. No incluye repuestos · Según cantidad de cámaras"
            />
          )}
          <div>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setOpciones((os) => [
                  ...os,
                  { clave: Math.max(-1, ...os.map((o) => o.clave)) + 1, nombre: "", precio: "" },
                ])
              }
              disabled={opciones.length >= 10}
            >
              <Plus />{" "}
              {conOpciones
                ? "Agregar otra opción"
                : "Tiene opciones con precio (ej. 6 meses / 1 año)"}
            </Button>
          </div>
        </section>

        {s && <CambiosPrecio cambios={s.cambios} />}
      </form>
    </Modal>
  );
}
