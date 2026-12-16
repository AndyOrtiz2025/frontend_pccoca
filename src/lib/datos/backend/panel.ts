import "server-only";
import type { Contrato } from "@/lib/datos/fuente";
import type * as Mock from "@/lib/datos/mock/api";
import type { Contadores } from "@/types/contadores";
import type { ResumenEmpleado } from "@/types/dashboard";
import { llamarBackend } from "./cliente";

/** Números del menú (de quien entra) y el dashboard del empleado (solo sus ventas, sin costos). */
export const obtenerContadores: Contrato<typeof Mock.obtenerContadores> = () =>
  llamarBackend<Contadores>("/contadores");

export const obtenerResumenEmpleado: Contrato<typeof Mock.obtenerResumenEmpleado> = () =>
  llamarBackend<ResumenEmpleado>("/dashboard/empleado");
