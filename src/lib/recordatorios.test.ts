import { beforeEach, describe, expect, it } from "vitest";
import { obtenerContadores } from "@/lib/datos/mock/api";
import { obtenerDashboard } from "@/lib/datos/mock/api-dashboard";
import {
  clientesParaRecordatorio,
  crearRecordatorio,
  editarRecordatorio,
  eliminarRecordatorio,
  hechoRecordatorio,
  obtenerRecordatorios,
  posponerRecordatorio,
  recordatoriosQueTocan,
  terminarRecordatorio,
  vaciarRecordatoriosTerminados,
} from "@/lib/datos/mock/api-recordatorios";
import { almacen, reiniciarAlmacen } from "./mocks/store";
import { listarNotificaciones } from "@/lib/datos/mock/notificaciones";
import {
  fechaDeVez,
  horaPospuesta,
  insistencia,
  isoALocal,
  localAIso,
  marcarHecho,
  textoInsistir,
  textoRepeticion,
  toca,
} from "./reglas/recordatorios";
import {
  posponerSchema,
  recordatorioSchema,
  type RecordatorioInput,
} from "@/schemas/recordatorio.schema";
import type { Recordatorio } from "@/types/recordatorio";
import { ReglaNegocioError, SinPermisoError } from "@/lib/errores";

beforeEach(() => reiniciarAlmacen());

const HORA = 3_600_000;
const en = (local: string) => new Date(localAIso(local));

const base: Recordatorio = {
  id: "r",
  dueno: "paola",
  titulo: "Declaración",
  inicio: "2026-01-31T08:00",
  repetir: { unidad: "meses", cada: 1 },
  insistirHoras: 24,
  vez: 0,
  creado: "2026-01-01T00:00:00.000Z",
  actualizado: "2026-01-01T00:00:00.000Z",
};

const datos = (extra: Partial<RecordatorioInput> = {}): RecordatorioInput => ({
  titulo: "Pagar la luz",
  nota: undefined,
  clienteId: undefined,
  fecha: "2026-12-05",
  hora: "09:00",
  repetir: { unidad: "meses", cada: 1 },
  insistirHoras: 24,
  ...extra,
});

describe("reglas de recordatorios", () => {
  it("hora de Guatemala ida y vuelta", () => {
    expect(localAIso("2026-12-05T08:00")).toBe("2026-12-05T14:00:00.000Z");
    expect(isoALocal("2026-12-05T14:00:00.000Z")).toBe("2026-12-05T08:00");
  });

  it("cada mes desde el 31: último día del mes y vuelve al 31", () => {
    const r = base.repetir;
    expect(fechaDeVez(base.inicio, r, 1)).toBe("2026-02-28T08:00");
    expect(fechaDeVez(base.inicio, r, 2)).toBe("2026-03-31T08:00");
    expect(fechaDeVez(base.inicio, r, 11)).toBe("2026-12-31T08:00");
    expect(fechaDeVez(base.inicio, r, 12)).toBe("2027-01-31T08:00");
    expect(fechaDeVez("2028-02-29T08:00", { unidad: "anios", cada: 1 }, 1)).toBe(
      "2029-02-28T08:00",
    );
    expect(fechaDeVez("2026-12-25T08:00", { unidad: "dias", cada: 15 }, 1)).toBe(
      "2027-01-09T08:00",
    );
    expect(fechaDeVez("2026-12-25T08:00", { unidad: "semanas", cada: 2 }, 1)).toBe(
      "2027-01-08T08:00",
    );
    expect(fechaDeVez("2026-12-25T08:00", { unidad: "una_vez", cada: 1 }, 3)).toBe(
      "2026-12-25T08:00",
    );
  });

  it("toca desde su fecha; pospuesto, no avisa hasta esa hora", () => {
    expect(toca(base, en("2026-01-31T07:59"))).toBe(false);
    expect(toca(base, en("2026-01-31T08:00"))).toBe(true);
    const pospuesto = { ...base, pospuestoHasta: en("2026-02-01T08:00").toISOString() };
    expect(toca(pospuesto, en("2026-01-31T12:00"))).toBe(false);
    expect(toca(pospuesto, en("2026-02-01T08:00"))).toBe(true);
    expect(toca({ ...base, terminado: { fecha: "x", motivo: "terminado" } })).toBe(false);
  });

  it("insiste: un aviso nuevo cada N horas", () => {
    const r = { ...base, insistirHoras: 2 };
    expect(insistencia(r, en("2026-01-31T09:59")).numero).toBe(0);
    const i = insistencia(r, en("2026-01-31T12:30"));
    expect(i).toEqual({ numero: 2, fecha: en("2026-01-31T12:00").toISOString() });
  });

  it("hecho: pasa a la siguiente que no ha llegado; de una vez se termina", () => {
    expect(marcarHecho(base, en("2026-02-02T10:00")).vez).toBe(1);
    // Se atrasó tres meses: no avisa por los que ya pasaron.
    expect(marcarHecho(base, en("2026-04-15T10:00")).vez).toBe(3);
    const pospuesto = { ...base, pospuestoHasta: "2026-02-10T00:00:00.000Z" };
    expect(marcarHecho(pospuesto, en("2026-02-02T10:00")).pospuestoHasta).toBeUndefined();
    const unaVez = { ...base, repetir: { unidad: "una_vez" as const, cada: 1 } };
    expect(marcarHecho(unaVez, en("2026-02-02T10:00")).terminado?.motivo).toBe("hecho");
  });

  it("textos y opciones de posponer", () => {
    expect(textoRepeticion({ unidad: "meses", cada: 1 })).toBe("Cada mes");
    expect(textoRepeticion({ unidad: "dias", cada: 15 })).toBe("Cada 15 días");
    expect(textoRepeticion({ unidad: "una_vez", cada: 1 })).toBe("Solo una vez");
    expect(textoInsistir(24)).toBe("Te avisa cada día");
    expect(textoInsistir(48)).toBe("Te avisa cada 2 días");
    expect(textoInsistir(1)).toBe("Te avisa cada hora");
    expect(textoInsistir(3)).toBe("Te avisa cada 3 horas");
    const ahora = en("2026-12-05T22:30");
    expect(horaPospuesta("1h", ahora)).toBe(en("2026-12-05T23:30").toISOString());
    expect(horaPospuesta("3h", ahora)).toBe(en("2026-12-06T01:30").toISOString());
    expect(horaPospuesta("manana", ahora)).toBe(en("2026-12-06T08:00").toISOString());
  });

  it("valida lo que manda el navegador", () => {
    expect(recordatorioSchema.safeParse(datos({ nota: "" })).data?.nota).toBeUndefined();
    expect(recordatorioSchema.safeParse(datos({ titulo: "a" })).success).toBe(false);
    expect(recordatorioSchema.safeParse(datos({ hora: "25:00" })).success).toBe(false);
    expect(recordatorioSchema.safeParse(datos({ insistirHoras: 5 })).success).toBe(false);
    expect(posponerSchema.safeParse({ opcion: "manana" }).success).toBe(true);
    expect(posponerSchema.safeParse({ fecha: "2026-12-01", hora: "08:00" }).success).toBe(true);
  });
});

describe("recordatorios de Paola y Oscar", () => {
  const ahora = en("2026-12-05T10:00");

  it("crear, ver, editar; cada quien los suyos", async () => {
    const r = await crearRecordatorio("paola", datos({ clienteId: "cf-1" }), ahora);
    expect(r).toMatchObject({ toca: true, clienteNombre: "Ana Ramírez", dueno: "paola" });
    const { activos } = await obtenerRecordatorios("paola", ahora);
    expect(activos[0]!.toca).toBe(true);
    expect((await obtenerRecordatorios("oscar", ahora)).activos.some((x) => x.id === r.id)).toBe(
      false,
    );
    await expect(hechoRecordatorio("oscar", r.id, ahora)).rejects.toBeInstanceOf(ReglaNegocioError);
    const editado = await editarRecordatorio("paola", r.id, datos({ fecha: "2026-12-20" }), ahora);
    expect(editado.toca).toBe(false);
    await expect(obtenerRecordatorios("empleado", ahora)).rejects.toBeInstanceOf(SinPermisoError);
  });

  it("solo Paola liga clientes frecuentes, y tienen que estar activos", async () => {
    await expect(
      crearRecordatorio("oscar", datos({ clienteId: "cf-1" }), ahora),
    ).rejects.toBeInstanceOf(SinPermisoError);
    await expect(crearRecordatorio("paola", datos({ clienteId: "no" }), ahora)).rejects.toThrow(
      /no existe/,
    );
    expect(clientesParaRecordatorio("oscar")).toEqual([]);
    expect(clientesParaRecordatorio("paola").length).toBeGreaterThan(0);
  });

  it("hecho, posponer y terminar", async () => {
    const r = await crearRecordatorio("paola", datos(), ahora);
    const pos = await posponerRecordatorio("paola", r.id, { opcion: "1h" }, ahora);
    expect(pos.toca).toBe(false);
    await expect(
      posponerRecordatorio("paola", r.id, { fecha: "2026-12-01", hora: "08:00" }, ahora),
    ).rejects.toThrow(/no haya pasado/);
    // Pospuesto, pero la fecha ya llegó: sí se puede marcar.
    expect(pos.llego).toBe(true);
    const hecho = await hechoRecordatorio("paola", r.id, ahora);
    expect(isoALocal(hecho.proxima)).toBe("2027-01-05T09:00");
    expect(hecho.llego).toBe(false);
    // Se respetan los tiempos: no se adelanta al otro mes antes de que llegue la fecha.
    await expect(hechoRecordatorio("paola", r.id, ahora)).rejects.toThrow(/Todavía no llega/);
    expect(
      isoALocal(
        (await obtenerRecordatorios("paola", ahora)).activos.find((x) => x.id === r.id)!.proxima,
      ),
    ).toBe("2027-01-05T09:00");
    await expect(eliminarRecordatorio("paola", r.id)).rejects.toThrow(/Primero termina/);
    await terminarRecordatorio("paola", r.id, ahora);
    await expect(hechoRecordatorio("paola", r.id, ahora)).rejects.toThrow(/terminado/);
    expect((await obtenerRecordatorios("paola", ahora)).terminados.map((x) => x.id)).toContain(
      r.id,
    );
    await eliminarRecordatorio("paola", r.id);
    expect(almacen().recordatorios.some((x) => x.id === r.id)).toBe(false);
  });

  it("vaciar quita solo los terminados de quien entra", async () => {
    const r = await crearRecordatorio("paola", datos(), ahora);
    await terminarRecordatorio("paola", r.id, ahora);
    const deOscar = await crearRecordatorio("oscar", datos(), ahora);
    await terminarRecordatorio("oscar", deOscar.id, ahora);
    expect(await vaciarRecordatoriosTerminados("paola")).toBe(1);
    expect(almacen().recordatorios.some((x) => x.id === r.id)).toBe(false);
    expect(almacen().recordatorios.some((x) => x.id === deOscar.id)).toBe(true);
    expect(almacen().recordatorios.some((x) => x.id === "rec-1")).toBe(true);
    await expect(vaciarRecordatoriosTerminados("empleado")).rejects.toThrow("No tienes permiso");
  });

  it("los terminados se borran solos al mes", async () => {
    const r = await crearRecordatorio("oscar", datos(), ahora);
    await terminarRecordatorio("oscar", r.id, ahora);
    const despues = new Date(ahora.getTime() + 31 * 24 * HORA);
    expect((await obtenerRecordatorios("oscar", despues)).terminados).toEqual([]);
  });

  it("avisa en la campanita, el menú y el Dashboard hasta que se marca", async () => {
    almacen().recordatorios = [];
    const r = await crearRecordatorio(
      "oscar",
      datos({ fecha: "2026-01-05", insistirHoras: 2 }),
      ahora,
    );
    const avisos = () =>
      listarNotificaciones("oscar", "oscar", ahora).lista.filter((n) => n.tipo === "recordatorio");
    expect(avisos()[0]).toMatchObject({ titulo: "Recordatorio: Pagar la luz", leida: false });
    expect(recordatoriosQueTocan("oscar", ahora)).toHaveLength(1);
    expect(recordatoriosQueTocan("empleado", ahora)).toEqual([]);
    expect((await obtenerDashboard("oscar", undefined, ahora)).recordatorios[0]?.id).toBe(r.id);
    expect((await obtenerContadores("oscar", "oscar")).recordatorios).toBe(1);
    await hechoRecordatorio("oscar", r.id, ahora);
    expect(avisos()).toEqual([]);
  });
});
