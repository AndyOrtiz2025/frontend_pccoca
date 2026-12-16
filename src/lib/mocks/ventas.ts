import type { Comprobante, LineaComprobante } from "@/types/movimiento";

/** Venta de prueba sin número: el almacén los numera en orden de fecha al arrancar. */
export type VentaDemo = Omit<Comprobante, "numero">;

const linea = (
  codigo: string,
  nombre: string,
  cantidad: number,
  precioUnitario: number,
): LineaComprobante => ({
  codigo,
  nombre,
  presentacion: "unidad",
  cantidad,
  precioUnitario,
  subtotal: cantidad * precioUnitario,
});

function venta(
  id: string,
  minutosAtras: number,
  usuario: string,
  atendio: string,
  lineas: LineaComprobante[],
  ahora: Date,
): VentaDemo {
  return {
    id,
    fecha: new Date(ahora.getTime() - minutosAtras * 60_000).toISOString(),
    atendio,
    usuario,
    lineas,
    total: lineas.reduce((t, l) => t + l.subtotal, 0),
  };
}

/**
 * Ventas de prueba de las últimas horas, para que el Dashboard no salga vacío al arrancar.
 * Incluye una de Ana para comprobar que Carlos solo ve las suyas.
 */
export function ventasDemo(ahora = new Date()): VentaDemo[] {
  return [
    venta(
      "V-demo-1",
      150,
      "carlos",
      "Carlos",
      [
        linea("LIB-0050", "Cuaderno universitario", 2, 15),
        linea("LIB-0061", "Lapicero azul", 3, 2),
      ],
      ahora,
    ),
    venta(
      "V-demo-2",
      75,
      "carlos",
      "Carlos",
      [linea("LIB-0021", "Hojas carta 75g (resma)", 1, 42)],
      ahora,
    ),
    venta(
      "V-demo-3",
      20,
      "carlos",
      "Carlos",
      [linea("LIB-0034", "Folder tamaño carta", 4, 2)],
      ahora,
    ),
    venta("V-demo-4", 40, "ana", "Ana", [linea("LIB-0065", "Marcadores permanentes", 2, 8)], ahora),
  ];
}

/** [días atrás, usuario, líneas (código, nombre, cantidad, precio)] */
const HISTORIAL: [number, string, [string, string, number, number][]][] = [
  [
    2,
    "carlos",
    [
      ["LIB-0021", "Hojas carta 75g (resma)", 2, 42],
      ["LIB-0034", "Folder tamaño carta", 10, 1.5],
    ],
  ],
  [
    3,
    "ana",
    [
      ["TEC-0012", "Memoria USB 32GB", 1, 65],
      ["LIB-0061", "Lapicero azul", 4, 2],
    ],
  ],
  [
    4,
    "carlos",
    [
      ["VAR-0021", "Esferas navideñas (caja 6)", 3, 30],
      ["VAR-0010", "Pita de regalo", 5, 3],
    ],
  ],
  [6, "carlos", [["TEC-0031", "Cartucho de tinta HP 664", 1, 145]]],
  [
    8,
    "ana",
    [
      ["LIB-0050", "Cuaderno universitario", 6, 15],
      ["LIB-0045", "Lápiz Mongol No. 2", 12, 2],
    ],
  ],
  [
    10,
    "carlos",
    [
      ["TEC-0020", "Mouse inalámbrico", 1, 85],
      ["TEC-0015", "Cable HDMI 1.5m", 2, 35],
    ],
  ],
  [
    12,
    "ana",
    [
      ["VAR-0003", "Marco para foto 8x10", 2, 25],
      ["LIB-0021", "Hojas carta 75g (resma)", 1, 42],
    ],
  ],
  [
    15,
    "carlos",
    [
      ["LIB-0034", "Folder tamaño carta", 20, 1.5],
      ["LIB-0065", "Marcadores permanentes", 3, 8],
    ],
  ],
  [18, "ana", [["TEC-0040", "Cargador tipo C", 2, 55]]],
  [
    21,
    "carlos",
    [
      ["LIB-0046", "Pliego de fomi", 4, 15],
      ["LIB-0040", "Papel de china", 24, 0.75],
    ],
  ],
  [
    33,
    "carlos",
    [
      ["LIB-0021", "Hojas carta 75g (resma)", 3, 42],
      ["TEC-0012", "Memoria USB 32GB", 2, 65],
    ],
  ],
  [
    36,
    "ana",
    [
      ["LIB-0050", "Cuaderno universitario", 10, 15],
      ["VAR-0010", "Pita de regalo", 8, 3],
    ],
  ],
  [
    40,
    "carlos",
    [
      ["TEC-0031", "Cartucho de tinta HP 664", 2, 145],
      ["LIB-0061", "Lapicero azul", 10, 2],
    ],
  ],
  [
    44,
    "ana",
    [
      ["VAR-0003", "Marco para foto 8x10", 1, 25],
      ["LIB-0034", "Folder tamaño carta", 12, 1.5],
    ],
  ],
];

/** Ventas de las últimas semanas, para que los reportes mensuales no salgan vacíos. */
export function ventasHistorialDemo(ahora = new Date()): VentaDemo[] {
  return HISTORIAL.map(([dias, usuario, lineas], i) =>
    venta(
      `V-demo-h${i + 1}`,
      dias * 24 * 60,
      usuario,
      usuario === "ana" ? "Ana" : "Carlos",
      lineas.map(([c, n, q, pr]) => linea(c, n, q, pr)),
      ahora,
    ),
  );
}
