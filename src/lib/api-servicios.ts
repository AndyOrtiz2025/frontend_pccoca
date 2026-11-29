import "server-only";
import type { Rol } from "@/lib/auth/roles";
import { ReglaNegocioError, SinPermisoError } from "@/lib/api";
import { almacen } from "@/lib/mocks/store";
import { normalizar } from "@/lib/reglas/busqueda";
import { mismoPrecio, precioDeServicio } from "@/lib/reglas/tramites";
import type { ServicioInput } from "@/schemas/servicio.schema";
import type { ServicioTecnico } from "@/types/servicio";
import type { CambioPrecioServicio } from "@/types/tramite";

// ─── Catálogo de servicios técnicos (solo Oscar, sección 10.3) ──

function exigirOscar(rol: Rol) {
  if (rol !== "oscar") throw new SinPermisoError();
}

export interface ServicioAdmin extends ServicioTecnico {
  /** Cambios de precio, el más reciente primero. */
  cambios: CambioPrecioServicio[];
}

/** Catálogo completo para Oscar: activos y desactivados, con sus cambios de precio. */
export async function obtenerServiciosAdmin(rol: Rol): Promise<ServicioAdmin[]> {
  exigirOscar(rol);
  const a = almacen();
  return a.servicios.map((s) => ({
    ...structuredClone(s),
    cambios: a.cambiosPrecioServicio
      .filter((c) => c.servicioId === s.id)
      .sort((x, y) => y.fecha.localeCompare(x.fecha)),
  }));
}

/** "Limpieza  de LAPTOP" es el mismo nombre que "limpieza de laptop". */
const clave = (texto: string) => normalizar(texto).replace(/\s+/g, " ").trim();

function nombreLibre(nombre: string, excepto?: string) {
  const repetido = almacen().servicios.find(
    (s) => s.id !== excepto && clave(s.nombre) === clave(nombre),
  );
  if (repetido) throw new ReglaNegocioError(`Ya existe el servicio "${repetido.nombre}"`);
}

/** Las opciones conservan su id si siguen con el mismo nombre (para las entradas que ya las usan). */
function opcionesDe(datos: ServicioInput, anteriores: ServicioTecnico["opciones"] = []) {
  if (datos.opciones.length === 0) return undefined;
  return datos.opciones.map((o) => ({
    id:
      anteriores.find((x) => normalizar(x.nombre) === normalizar(o.nombre))?.id ??
      `op-${crypto.randomUUID().slice(0, 8)}`,
    nombre: o.nombre,
    precio: o.precio,
  }));
}

export async function crearServicio(rol: Rol, datos: ServicioInput): Promise<ServicioTecnico> {
  exigirOscar(rol);
  nombreLibre(datos.nombre);
  const servicio: ServicioTecnico = {
    id: `srv-${crypto.randomUUID()}`,
    nombre: datos.nombre,
    descripcion: datos.descripcion ?? null,
    precio: precioDeServicio(datos),
    opciones: opcionesDe(datos),
    icono: datos.icono,
  };
  almacen().servicios.push(servicio);
  return servicio;
}

/** Editar: si el precio cambió, queda guardado quién lo cambió y de cuánto a cuánto. */
export async function editarServicio(
  rol: Rol,
  id: string,
  datos: ServicioInput,
  usuario: string,
  ahora = new Date(),
): Promise<ServicioTecnico> {
  exigirOscar(rol);
  const a = almacen();
  const servicio = a.servicios.find((s) => s.id === id);
  if (!servicio) throw new ReglaNegocioError("Ese servicio ya no existe");
  nombreLibre(datos.nombre, id);
  const precio = precioDeServicio(datos);
  if (!mismoPrecio(servicio.precio, precio)) {
    a.cambiosPrecioServicio.push({
      servicioId: id,
      fecha: ahora.toISOString(),
      por: usuario,
      antes: servicio.precio,
      ahora: precio,
    });
  }
  Object.assign(servicio, {
    nombre: datos.nombre,
    descripcion: datos.descripcion ?? null,
    precio,
    opciones: opcionesDe(datos, servicio.opciones),
    icono: datos.icono,
  });
  return servicio;
}

/** Desactivar (ya no le sale al empleado) o reactivar. Nunca se borra. */
export async function cambiarActivoServicio(rol: Rol, id: string, activo: boolean) {
  exigirOscar(rol);
  const servicio = almacen().servicios.find((s) => s.id === id);
  if (!servicio) throw new ReglaNegocioError("Ese servicio ya no existe");
  servicio.activo = activo;
}
