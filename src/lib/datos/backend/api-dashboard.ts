import "server-only";
import type { Contrato } from "@/lib/datos/fuente";
import type * as Mock from "@/lib/datos/mock/api-dashboard";
import type { DashboardAdmin } from "@/types/dashboard";
import { llamarBackend } from "./cliente";

/** Dashboard de Paola u Oscar contra el backend (cada quien de sus categorías). */
export const obtenerDashboard: Contrato<typeof Mock.obtenerDashboard> = (_rol, dia) =>
  llamarBackend<DashboardAdmin>("/dashboard", { consulta: { dia } });
