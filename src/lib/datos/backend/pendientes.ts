import "server-only";
import type { Contrato } from "@/lib/datos/fuente";
import type * as Mock from "@/lib/datos/mock/api";
import type {
  Cargo,
  CuentaPendiente,
  DetalleCuenta,
  PagoCuenta,
  ResumenCuenta,
  ResumenPendientes,
} from "@/types/pendiente";
import { ErrorBackend, llamarBackend } from "./cliente";

/**
 * Pendientes (fiado) contra el backend. Quién registra lo pone el backend con la sesión; el
 * precio de un cargo es el del día en que se lo llevó. La clave de idempotencia de la ruta viaja
 * sola en la cabecera.
 */
const cuenta = (id: string) => `/cuentas/${encodeURIComponent(id)}`;

export const obtenerCuentas: Contrato<typeof Mock.obtenerCuentas> = () =>
  llamarBackend<ResumenCuenta[]>("/cuentas");

export const obtenerCuenta: Contrato<typeof Mock.obtenerCuenta> = async (_rol, id) => {
  try {
    return await llamarBackend<DetalleCuenta>(cuenta(id));
  } catch (e) {
    if (e instanceof ErrorBackend && e.status === 404) return null;
    throw e;
  }
};

export const obtenerResumenPendientes: Contrato<typeof Mock.obtenerResumenPendientes> = () =>
  llamarBackend<ResumenPendientes>("/cuentas/resumen");

export const crearCuenta: Contrato<typeof Mock.crearCuenta> = (datos) =>
  llamarBackend<CuentaPendiente>("/cuentas", { metodo: "POST", cuerpo: datos });

export const editarCuenta: Contrato<typeof Mock.editarCuenta> = (id, datos) =>
  llamarBackend<CuentaPendiente>(cuenta(id), { metodo: "PATCH", cuerpo: datos });

export const eliminarCuenta: Contrato<typeof Mock.eliminarCuenta> = async (id) => {
  await llamarBackend<void>(cuenta(id), { metodo: "DELETE" });
};

export const agregarCargo: Contrato<typeof Mock.agregarCargo> = (cuentaId, datos) =>
  llamarBackend<Cargo>(`${cuenta(cuentaId)}/cargos`, { metodo: "POST", cuerpo: datos });

export const editarCargo: Contrato<typeof Mock.editarCargo> = (cuentaId, cargoId, datos) =>
  llamarBackend<Cargo>(`${cuenta(cuentaId)}/cargos/${encodeURIComponent(cargoId)}`, {
    metodo: "PATCH",
    cuerpo: datos,
  });

type ResultadoPago = { pago: PagoCuenta; detalle: DetalleCuenta };

export const registrarAbono: Contrato<typeof Mock.registrarAbono> = (cuentaId, monto, nota) =>
  llamarBackend<ResultadoPago>(`${cuenta(cuentaId)}/abonos`, {
    metodo: "POST",
    cuerpo: { monto, ...(nota && { nota }) },
  });

export const pagarCargos: Contrato<typeof Mock.pagarCargos> = (cuentaId, cargoIds, nota) =>
  llamarBackend<ResultadoPago>(`${cuenta(cuentaId)}/pagar-cargos`, {
    metodo: "POST",
    cuerpo: { cargoIds, ...(nota && { nota }) },
  });
