import { Suspense } from "react";
import type { Metadata } from "next";
import { AccesoShell } from "@/components/acceso/AccesoShell";
import { RestablecerForm } from "@/components/acceso/RestablecerForm";
import { TarjetaAcceso } from "@/components/acceso/TarjetaAcceso";

export const metadata: Metadata = { title: "Nueva contraseña" };

/** El token viene en el enlace del correo: se lee al abrirlo, no al construir la página. */
async function Formulario({
  searchParams,
}: {
  searchParams: PageProps<"/restablecer">["searchParams"];
}) {
  const { token } = await searchParams;
  return <RestablecerForm token={typeof token === "string" ? token : ""} />;
}

/** Pantalla del enlace del correo: crear nueva contraseña (Paola y Oscar). */
export default function Restablecer({ searchParams }: PageProps<"/restablecer">) {
  return (
    <AccesoShell>
      <TarjetaAcceso volver={{ href: "/", label: "Volver a iniciar sesión" }}>
        <Suspense>
          <Formulario searchParams={searchParams} />
        </Suspense>
      </TarjetaAcceso>
    </AccesoShell>
  );
}
