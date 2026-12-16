import type { Metadata } from "next";
import { connection } from "next/server";
import { CuadreCaja } from "@/components/caja/CuadreCaja";
import { obtenerModulosTramite, obtenerTramitesAdmin } from "@/lib/api";
import { obtenerDiaCaja } from "@/lib/api-caja";
import { opcionesCatalogo } from "@/lib/reglas/caja";
import { diaDeGuatemala } from "@/lib/fechas";
import { diaSchema } from "@/schemas/caja.schema";

export const metadata: Metadata = { title: "Cuadre de caja" };

/** Cuadre de caja del día (solo Paola). `?dia=AAAA-MM-DD` para revisar días anteriores. */
export default async function Page({ searchParams }: PageProps<"/paola/caja">) {
  await connection();
  const hoy = diaDeGuatemala(new Date());
  const pedido = diaSchema.safeParse((await searchParams).dia);
  const dia = pedido.success && pedido.data <= hoy ? pedido.data : hoy;
  const [datos, modulos, tramites] = await Promise.all([
    obtenerDiaCaja("paola", dia),
    obtenerModulosTramite(),
    obtenerTramitesAdmin("paola"),
  ]);
  return <CuadreCaja dia={datos} hoy={hoy} catalogo={opcionesCatalogo(modulos, tramites)} />;
}
