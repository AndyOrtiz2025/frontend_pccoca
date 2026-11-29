"use client";

import { cn } from "@/lib/cn";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Ban, KeyRound, LoaderCircle, Pencil, Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import {
  Button,
  Card,
  Chip,
  Confirmar,
  Field,
  Input,
  Modal,
  SearchInput,
  Table,
  TBody,
  Tabs,
  Td,
  Th,
  THead,
  Tr,
  useToast,
  ENCABEZADO_PESTANAS,
} from "@/components/ui";
import { useErrorApi } from "@/hooks/useErrorApi";
import { formatFecha, haceCuanto } from "@/lib/fechas";
import { pedirApi, postApi } from "@/lib/http";
import { normalizar } from "@/lib/reglas/busqueda";
import { formatearTelefono } from "@/lib/reglas/clientes";
import {
  asignarContrasenaSchema,
  crearEmpleadoSchema,
  editarEmpleadoSchema,
} from "@/schemas/usuario.schema";
import type { UsuarioVista } from "@/types/usuario";
import { CampoContrasena, REGLAS_CONTRASENA } from "./CampoContrasena";
import { ErrorGeneral, useFormulario } from "@/hooks/useFormulario";

const ruta = (u: string) => `/api/usuarios/${encodeURIComponent(u)}`;

/** Usuarios: Oscar crea, edita, asigna contraseña, desactiva y elimina empleados. */
export function ListaUsuarios({ empleados }: { empleados: UsuarioVista[] }) {
  const router = useRouter();
  const toast = useToast();
  const manejarError = useErrorApi();
  const [pestana, setPestana] = useState<"activos" | "desactivados">("activos");
  const [consulta, setConsulta] = useState("");
  const [editando, setEditando] = useState<UsuarioVista | "nuevo" | null>(null);
  const [contrasena, setContrasena] = useState<UsuarioVista | null>(null);
  const [desactivar, setDesactivar] = useState<UsuarioVista | null>(null);
  const [eliminar, setEliminar] = useState<UsuarioVista | null>(null);

  const activos = empleados.filter((e) => e.activo).length;
  const q = normalizar(consulta);
  const visibles = empleados
    .filter((e) => (pestana === "activos" ? e.activo : !e.activo))
    .filter((e) => !q || normalizar(`${e.nombre} ${e.usuario}`).includes(q));

  async function cambiarActivo(u: UsuarioVista, activo: boolean) {
    try {
      await postApi(`${ruta(u.usuario)}/activo`, { activo });
      toast(activo ? `${u.nombre} puede volver a entrar` : `${u.nombre} desactivado`, "success");
      setDesactivar(null);
      router.refresh();
    } catch (e) {
      manejarError(e);
    }
  }

  async function confirmarEliminar() {
    if (!eliminar) return;
    try {
      await pedirApi("DELETE", ruta(eliminar.usuario));
      toast(`${eliminar.nombre} eliminado`, "success");
      setEliminar(null);
      router.refresh();
    } catch (e) {
      manejarError(e);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-body text-ink-muted">
          Cuentas de los empleados. Si uno olvida su contraseña, asígnale una nueva desde aquí.
        </p>
        <Button onClick={() => setEditando("nuevo")}>
          <Plus /> Nuevo empleado
        </Button>
      </div>

      <Card className="min-w-0">
        <div className={cn("px-4 pt-3", ENCABEZADO_PESTANAS)}>
          <Tabs
            ariaLabel="Empleados"
            value={pestana}
            onChange={setPestana}
            items={[
              { value: "activos", label: "Activos", count: activos },
              { value: "desactivados", label: "Desactivados", count: empleados.length - activos },
            ]}
          />
        </div>
        <div className="px-4 py-3">
          <SearchInput
            aria-label="Buscar empleado"
            placeholder="Buscar por nombre o usuario"
            value={consulta}
            onChange={(e) => setConsulta(e.target.value)}
            className="w-80"
          />
        </div>
        {visibles.length === 0 ? (
          <p className="px-5 pt-4 pb-10 text-center text-body text-ink-muted">
            No hay empleados en esta vista.
          </p>
        ) : (
          <Table aria-label="Empleados">
            <THead>
              <tr>
                <Th>Empleado</Th>
                <Th>Usuario</Th>
                <Th>Teléfono</Th>
                <Th>Último ingreso</Th>
                <Th>
                  <span className="sr-only">Acciones</span>
                </Th>
              </tr>
            </THead>
            <TBody>
              {visibles.map((e) => (
                <Tr key={e.usuario}>
                  <Td className="py-2.5">
                    <span className="flex items-center gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-navy-900 text-small font-semibold text-white">
                        {e.nombre[0]?.toUpperCase()}
                      </span>
                      <span>
                        <span className="block font-semibold text-ink-strong">{e.nombre}</span>
                        <span className="text-small text-ink-muted">
                          Desde {formatFecha(e.creado)}
                        </span>
                      </span>
                      {!e.activo && <Chip>Desactivado</Chip>}
                    </span>
                  </Td>
                  <Td className="font-mono text-small">{e.usuario}</Td>
                  <Td className="text-ink-muted">{e.telefono ?? "—"}</Td>
                  <Td className="text-ink-muted">
                    {e.ultimoIngreso ? haceCuanto(e.ultimoIngreso) : "Nunca"}
                  </Td>
                  <Td>
                    <span className="flex justify-end gap-1.5">
                      <Button
                        variant="icon"
                        size="sm"
                        aria-label={`Editar ${e.nombre}`}
                        onClick={() => setEditando(e)}
                      >
                        <Pencil />
                      </Button>
                      <Button
                        variant="icon"
                        size="sm"
                        aria-label={`Asignar contraseña a ${e.nombre}`}
                        onClick={() => setContrasena(e)}
                      >
                        <KeyRound />
                      </Button>
                      {e.activo ? (
                        <Button
                          variant="icon"
                          size="sm"
                          aria-label={`Desactivar a ${e.nombre}`}
                          onClick={() => setDesactivar(e)}
                        >
                          <Ban />
                        </Button>
                      ) : (
                        <Button
                          variant="icon"
                          size="sm"
                          aria-label={`Reactivar a ${e.nombre}`}
                          onClick={() => cambiarActivo(e, true)}
                        >
                          <RotateCcw />
                        </Button>
                      )}
                      <Button
                        variant="icon"
                        size="sm"
                        aria-label={`Eliminar a ${e.nombre}`}
                        onClick={() => setEliminar(e)}
                      >
                        <Trash2 />
                      </Button>
                    </span>
                  </Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        )}
      </Card>

      {editando && (
        <ModalEmpleado
          empleado={editando === "nuevo" ? null : editando}
          onClose={() => setEditando(null)}
        />
      )}
      {contrasena && (
        <ModalAsignarContrasena empleado={contrasena} onClose={() => setContrasena(null)} />
      )}
      {desactivar && (
        <Confirmar
          titulo={`¿Desactivar a ${desactivar.nombre}?`}
          textoConfirmar="Desactivar"
          peligro
          onConfirmar={() => cambiarActivo(desactivar, false)}
          onCancelar={() => setDesactivar(null)}
        >
          Ya no podrá entrar y, si tiene la sesión abierta, se le cierra. Puedes reactivarlo cuando
          quieras.
        </Confirmar>
      )}
      {eliminar && (
        <Confirmar
          titulo={`¿Está seguro de eliminar a: ${eliminar.nombre}?`}
          textoConfirmar="Sí, eliminar"
          peligro
          onConfirmar={confirmarEliminar}
          onCancelar={() => setEliminar(null)}
        >
          Se borra su cuenta y no podrá entrar. Sus ventas y fiados se conservan con su nombre. El
          usuario <strong>{eliminar.usuario}</strong> no se podrá volver a usar.
        </Confirmar>
      )}
    </div>
  );
}

/** Nuevo empleado (con contraseña) o editar nombre y teléfono. */
function ModalEmpleado({
  empleado,
  onClose,
}: {
  empleado: UsuarioVista | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const { errores, limpiar, guardando, enviar } = useFormulario();
  const [nombre, setNombre] = useState(empleado?.nombre ?? "");
  const [usuario, setUsuario] = useState(empleado?.usuario ?? "");
  const [usuarioTocado, setUsuarioTocado] = useState(false);
  const [telefono, setTelefono] = useState(empleado?.telefono ?? "");
  const [nueva, setNueva] = useState("");
  const [confirmar, setConfirmar] = useState("");

  // Sugerir usuario al salir del nombre (solo al crear y si Oscar no lo escribió él mismo).
  async function sugerir() {
    if (empleado || usuarioTocado || nombre.trim().length < 2) return;
    try {
      const res = await fetch(`/api/usuarios/sugerir?nombre=${encodeURIComponent(nombre)}`);
      const d = (await res.json()) as { usuario?: string };
      if (d.usuario) setUsuario(d.usuario);
    } catch {
      // Si falla, Oscar lo escribe.
    }
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    const ok = empleado
      ? await enviar(editarEmpleadoSchema, { nombre, telefono }, (d) =>
          pedirApi("PATCH", ruta(empleado.usuario), d),
        )
      : await enviar(crearEmpleadoSchema, { nombre, usuario, telefono, nueva, confirmar }, (d) =>
          postApi("/api/usuarios", d),
        );
    if (!ok) return;
    toast(
      empleado ? "Cambios guardados" : `${nombre.trim()} ya puede entrar como ${usuario}`,
      "success",
    );
    onClose();
    router.refresh();
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={empleado ? "Editar empleado" : "Nuevo empleado"}
      subtitle={empleado ? `Usuario: ${empleado.usuario}` : "Entrará con su usuario y contraseña"}
      size="sm"
      footer={
        <>
          <ErrorGeneral mensaje={errores.general} className="mr-auto" />
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="form-empleado" disabled={guardando}>
            {guardando ? <LoaderCircle className="animate-spin" /> : <Save />}
            {empleado ? "Guardar" : "Crear empleado"}
          </Button>
        </>
      }
    >
      <form id="form-empleado" onSubmit={guardar} noValidate className="flex flex-col gap-4">
        <Field label="Nombre" error={errores.nombre}>
          {(id, d) => (
            <Input
              id={id}
              aria-describedby={d}
              autoFocus
              maxLength={60}
              placeholder="Ej. Luis Pérez"
              value={nombre}
              onChange={(e) => {
                setNombre(e.target.value);
                limpiar("nombre");
              }}
              onBlur={sugerir}
            />
          )}
        </Field>
        {!empleado && (
          <Field
            label="Usuario"
            error={errores.usuario}
            hint="Con esto entra. Letras sin tilde, números y punto."
          >
            {(id, d) => (
              <Input
                id={id}
                aria-describedby={d}
                className="font-mono"
                autoComplete="off"
                maxLength={20}
                value={usuario}
                onChange={(e) => {
                  setUsuario(e.target.value.toLowerCase().replace(/[^a-z0-9.]/g, ""));
                  setUsuarioTocado(true);
                  limpiar("usuario");
                }}
              />
            )}
          </Field>
        )}
        <Field label="Teléfono (opcional)" error={errores.telefono}>
          {(id, d) => (
            <Input
              id={id}
              aria-describedby={d}
              inputMode="numeric"
              maxLength={9}
              placeholder="5412-8890"
              value={telefono}
              onChange={(e) => {
                setTelefono(formatearTelefono(e.target.value));
                limpiar("telefono");
              }}
            />
          )}
        </Field>
        {!empleado && (
          <>
            <CampoContrasena
              label="Contraseña"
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
          </>
        )}
      </form>
    </Modal>
  );
}

/** Asignar contraseña nueva: solo nueva y confirmar (el empleado la olvidó). */
function ModalAsignarContrasena({
  empleado,
  onClose,
}: {
  empleado: UsuarioVista;
  onClose: () => void;
}) {
  const toast = useToast();
  const { errores, limpiar, guardando, enviar } = useFormulario();
  const [nueva, setNueva] = useState("");
  const [confirmar, setConfirmar] = useState("");

  async function guardar(e: FormEvent) {
    e.preventDefault();
    const ok = await enviar(asignarContrasenaSchema, { nueva, confirmar }, (d) =>
      postApi(`${ruta(empleado.usuario)}/contrasena`, d),
    );
    if (!ok) return;
    toast(`Contraseña nueva para ${empleado.nombre}`, "success");
    onClose();
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Asignar contraseña"
      subtitle={`${empleado.nombre} · ${empleado.usuario}`}
      size="sm"
      footer={
        <>
          <ErrorGeneral mensaje={errores.general} className="mr-auto" />
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="form-asignar" disabled={guardando}>
            {guardando ? <LoaderCircle className="animate-spin" /> : <KeyRound />}
            Asignar contraseña
          </Button>
        </>
      }
    >
      <form id="form-asignar" onSubmit={guardar} noValidate className="flex flex-col gap-4">
        <p className="text-small text-ink-muted">
          La contraseña anterior deja de servir y, si tiene la sesión abierta, se le cierra.
        </p>
        <CampoContrasena
          label="Nueva contraseña"
          valor={nueva}
          autoFocus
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
      </form>
    </Modal>
  );
}
