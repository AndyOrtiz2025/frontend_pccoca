import type { Comentario, NotaPersonal } from "@/types/comentario";

/** Comentarios de ejemplo: 2 nuevos para Paola y 1 para Oscar (datos inventados). */
export const COMENTARIOS_DEMO: Comentario[] = [
  {
    id: "cm-1",
    para: "paola",
    deUsuario: "carlos",
    de: "Carlos",
    mensaje: "Se acabaron los folders tamaño oficio, ¿pedimos más?",
    fecha: "2026-11-27T15:20:00.000Z",
  },
  {
    id: "cm-2",
    para: "paola",
    deUsuario: "ana",
    de: "Ana",
    mensaje: "Varios clientes preguntan por papel de china dorado para diciembre.",
    fecha: "2026-11-28T14:05:00.000Z",
  },
  {
    id: "cm-3",
    para: "oscar",
    deUsuario: "carlos",
    de: "Carlos",
    mensaje: "La impresora 2 está manchando las hojas.",
    fecha: "2026-11-28T16:40:00.000Z",
  },
  {
    id: "cm-4",
    para: "paola",
    deUsuario: "carlos",
    de: "Carlos",
    mensaje: "Ya no hay sobres manila.",
    fecha: "2026-11-20T16:00:00.000Z",
    visto: "2026-11-20T18:00:00.000Z",
    entendido: "2026-11-20T18:01:00.000Z",
  },
];

export const NOTAS_DEMO: NotaPersonal[] = [
  {
    id: "np-1",
    dueno: "paola",
    titulo: "Pedidos de diciembre",
    contenido: "Papel de china dorado y plateado, adornos navideños, más folders oficio.",
    creada: "2026-11-25T15:00:00.000Z",
    editada: "2026-11-25T15:00:00.000Z",
  },
  {
    id: "np-2",
    dueno: "oscar",
    titulo: "Repuestos por cotizar",
    contenido: "Cabezal impresora 2, cargador Lenovo 65W.",
    creada: "2026-11-26T15:00:00.000Z",
    editada: "2026-11-26T15:00:00.000Z",
  },
];
