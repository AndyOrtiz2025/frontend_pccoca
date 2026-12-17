import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { VentaProvider } from "@/components/venta/VentaContext";
import { obtenerContadores, obtenerTodosParaVenta } from "@/lib/api";
import { obtenerSesion } from "@/lib/auth/server";
import { siNoEstaConectado } from "@/lib/datos/backend/no-conectado";
import { PERFILES, SALIR, type Rol } from "@/lib/auth/roles";
import { AppShell } from "./AppShell";

async function ShellConSesion({ rol, children }: { rol: Rol; children: ReactNode }) {
  const sesion = await obtenerSesion();
  // El proxy revisa la firma; aquí además se revisa que la cuenta siga activa y con la misma
  // contraseña. Si no, se borra la cookie y se vuelve a elegir perfil.
  if (!sesion || sesion.rol !== rol) redirect(SALIR);
  const nombre = sesion.nombre;
  const shell = (
    <AppShell
      rol={rol}
      usuario={{
        nombre,
        cargo: PERFILES[rol].cargo,
        login: sesion.usuario,
        fotoUrl: sesion.fotoUrl,
      }}
      contadores={await siNoEstaConectado(obtenerContadores(rol, sesion.usuario), {})}
    >
      {children}
    </AppShell>
  );
  if (rol !== "empleado") return shell;

  // Solo el Empleado vende (sección 9.1): recibe el catálogo SIN costo ni stock exacto.
  return (
    <VentaProvider
      usuario={sesion.usuario ?? nombre}
      productosIniciales={await siNoEstaConectado(obtenerTodosParaVenta(), [])}
    >
      {shell}
    </VentaProvider>
  );
}

/**
 * Layout común de las pantallas protegidas (menú lateral + barra superior).
 * Lo usa el layout.tsx de cada rol en app/(dashboard)/.
 */
export function DashboardLayout({ rol, children }: { rol: Rol; children: ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-gray-100 lg:pl-sidebar" />}>
      <ShellConSesion rol={rol}>{children}</ShellConSesion>
    </Suspense>
  );
}
