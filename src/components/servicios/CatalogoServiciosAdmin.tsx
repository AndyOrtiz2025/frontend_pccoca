"use client";

import { useState } from "react";
import { Plus, Wrench } from "lucide-react";
import { Button, Card, Checkbox, SearchInput } from "@/components/ui";
import type { ServicioAdmin } from "@/lib/api-servicios";
import { formatFecha } from "@/lib/fechas";
import { formatPrecio } from "@/lib/format";
import { normalizar } from "@/lib/reglas/busqueda";
import { servicioActivo } from "@/types/servicio";
import {
  AccionesCatalogo,
  FiltroPildora,
  useCambiarActivo,
} from "@/components/tramites/AccionesCatalogo";
import { TarjetaServicio } from "./CatalogoServicios";
import { ModalServicio } from "./ModalServicio";

/** Pantalla 10 (Oscar): catálogo de servicios técnicos con agregar, editar y desactivar. */
export function CatalogoServiciosAdmin({ servicios }: { servicios: ServicioAdmin[] }) {
  const [consulta, setConsulta] = useState("");
  const [sinPrecio, setSinPrecio] = useState(false);
  const [verDesactivados, setVerDesactivados] = useState(false);
  const [editando, setEditando] = useState<ServicioAdmin | null | "nuevo">(null);

  const sinPrecioLista = servicios.filter((s) => servicioActivo(s) && s.precio.monto === null);
  const desactivados = servicios.filter((s) => !servicioActivo(s)).length;
  const palabras = normalizar(consulta).split(/\s+/).filter(Boolean);
  const visibles = servicios
    .filter((s) => verDesactivados || servicioActivo(s))
    .filter((s) => (sinPrecio ? s.precio.monto === null : true))
    .filter((s) => {
      const texto = normalizar(`${s.nombre} ${s.descripcion ?? ""}`);
      return palabras.every((p) => texto.includes(p));
    });

  const cambiarActivo = useCambiarActivo("/api/servicios");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-body text-ink-muted">
          Lo que cambies aquí lo ven los empleados al momento en su catálogo.
        </p>
        <Button onClick={() => setEditando("nuevo")}>
          <Plus /> Nuevo servicio
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <SearchInput
          aria-label="Buscar servicio"
          placeholder="Buscar servicio"
          value={consulta}
          onChange={(e) => setConsulta(e.target.value)}
          className="w-72"
        />
        <FiltroPildora
          activo={sinPrecio}
          onCambio={() => setSinPrecio((v) => !v)}
          texto="Según revisión"
          cuantos={sinPrecioLista.length}
        />
        {desactivados > 0 && (
          <Checkbox
            checked={verDesactivados}
            onChange={setVerDesactivados}
            label={`Ver desactivados (${desactivados})`}
          />
        )}
      </div>

      {visibles.length === 0 ? (
        <Card className="flex flex-col items-center gap-2 px-6 py-14 text-center">
          <Wrench className="size-8 text-gray-300" strokeWidth={1.5} />
          <p className="text-body text-ink-muted">No hay servicios aquí.</p>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {visibles.map((s) => {
            const activo = servicioActivo(s);
            const ultimo = s.cambios[0];
            return (
              <TarjetaServicio
                key={s.id}
                servicio={s}
                apagado={!activo}
                acciones={
                  <AccionesCatalogo
                    nombre={s.nombre}
                    activo={activo}
                    onEditar={() => setEditando(s)}
                    onActivo={(v) => cambiarActivo(s, v)}
                  />
                }
                extra={
                  ultimo && (
                    <p className="mt-0.5 text-badge text-ink-muted">
                      Antes {formatPrecio(ultimo.antes)} · {formatFecha(ultimo.fecha)}
                    </p>
                  )
                }
              />
            );
          })}
        </div>
      )}

      {editando && (
        <ModalServicio
          servicio={editando === "nuevo" ? null : editando}
          onClose={() => setEditando(null)}
        />
      )}
    </div>
  );
}
