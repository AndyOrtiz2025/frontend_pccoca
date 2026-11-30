import "server-only";
import { connection } from "next/server";
import { clientesParaRecordatorio, obtenerRecordatorios } from "@/lib/api-recordatorios";
import { PaginaRecordatorios } from "./PaginaRecordatorios";

/** Pestaña de Recordatorios de Paola u Oscar. */
export async function RecordatoriosDe({ rol }: { rol: "paola" | "oscar" }) {
  await connection();
  const [{ activos, terminados }, clientes] = await Promise.all([
    obtenerRecordatorios(rol),
    clientesParaRecordatorio(rol),
  ]);
  return (
    <PaginaRecordatorios rol={rol} activos={activos} terminados={terminados} clientes={clientes} />
  );
}
