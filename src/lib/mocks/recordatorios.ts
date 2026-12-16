import type { Recordatorio } from "@/types/recordatorio";

/** Recordatorios de ejemplo: uno que ya toca y otros que vienen después. */
export const RECORDATORIOS_DEMO: Recordatorio[] = [
  {
    id: "rec-1",
    dueno: "paola",
    titulo: "Declaración mensual de Ana Ramírez",
    nota: "IVA pequeño contribuyente. Pedirle las facturas del mes.",
    clienteId: "cf-1",
    inicio: "2026-11-05T08:00",
    repetir: { unidad: "meses", cada: 1 },
    insistirHoras: 24,
    vez: 0,
    creado: "2026-11-01T15:00:00.000Z",
    actualizado: "2026-11-01T15:00:00.000Z",
  },
  {
    id: "rec-2",
    dueno: "paola",
    titulo: "Renovar licencia del antivirus de la caja",
    inicio: "2027-03-15T09:00",
    repetir: { unidad: "anios", cada: 1 },
    insistirHoras: 24,
    vez: 0,
    creado: "2026-11-01T15:00:00.000Z",
    actualizado: "2026-11-01T15:00:00.000Z",
  },
  {
    id: "rec-3",
    dueno: "oscar",
    titulo: "Mantenimiento de cámaras de la Municipalidad",
    nota: "Limpiar lentes y revisar el DVR.",
    inicio: "2026-11-20T10:00",
    repetir: { unidad: "dias", cada: 15 },
    insistirHoras: 4,
    vez: 0,
    creado: "2026-11-01T15:00:00.000Z",
    actualizado: "2026-11-01T15:00:00.000Z",
  },
];
