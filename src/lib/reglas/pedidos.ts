import { nivelParaPedir, unidadesDisponibles } from "@/lib/reglas/inventario";
import type { EstadoPedido, LineaPedido, Pedido, SugerenciaPedido } from "@/types/pedido";
import type { Categoria, Presentacion, Producto } from "@/types/producto";
import type { Compra, LineaCompra, ProductoDeProveedor, Proveedor } from "@/types/proveedor";

/** Cuánto falta por llegar de una línea (0 si ya no se espera). */
export function faltan(l: LineaPedido): number {
  return l.estado === "pendiente" ? Math.max(0, l.cantidad - l.recibidas) : 0;
}

/**
 * Estado del pedido, calculado de sus líneas:
 * - Por llegar: nada ha llegado y hay algo pendiente.
 * - Llegó una parte: algo llegó y todavía se espera algo más.
 * - Recibido: ya no se espera nada y algo llegó.
 * - Cancelado: ya no se espera nada y no llegó nada.
 */
export function estadoPedido(p: Pick<Pedido, "lineas">): EstadoPedido {
  const algoLlego = p.lineas.some((l) => l.recibidas > 0);
  const seEspera = p.lineas.some((l) => l.estado === "pendiente");
  if (seEspera) return algoLlego ? "parcial" : "pendiente";
  return algoLlego ? "recibido" : "cancelado";
}

export const pedidoAbierto = (p: Pick<Pedido, "lineas">) => {
  const e = estadoPedido(p);
  return e === "pendiente" || e === "parcial";
};

/** "P-0007": siguiente número de pedido. */
export function siguienteNumeroPedido(pedidos: Pick<Pedido, "numero">[]): string {
  const max = pedidos.reduce((m, p) => Math.max(m, Number(p.numero.slice(2)) || 0), 0);
  return `P-${String(max + 1).padStart(4, "0")}`;
}

/**
 * Productos que se están acabando y que surte este proveedor (o que no tienen proveedor):
 * primero los agotados y críticos. Los fraccionables se piden por caja.
 */
export function sugerirPedido(
  productos: Producto[],
  proveedor: { id: string; surte: Categoria[] },
  categorias: Categoria[],
): SugerenciaPedido[] {
  const orden = { critico: 0, bajo: 1 } as const;
  return productos
    .filter(
      (p) =>
        p.activo &&
        categorias.includes(p.categoria) &&
        proveedor.surte.includes(p.categoria) &&
        (p.proveedorId === undefined || p.proveedorId === proveedor.id),
    )
    .flatMap((p): SugerenciaPedido[] => {
      // Con cajas en bodega no hace falta pedir todavía: primero se abren.
      const nivel = nivelParaPedir(p);
      if (nivel === "ok") return [];
      const s = p.stock;
      // Se sugiere lo que falta para volver a verde con holgura: el doble del "medio".
      const objetivo = p.alerta.medio * 2;
      if (s.tipo === "fraccionable") {
        const u = p.fraccionable?.unidadesPorPaquete ?? 1;
        return [
          {
            productoId: p.id,
            presentacion: "paquete",
            cantidad: Math.max(1, Math.ceil((objetivo - unidadesDisponibles(s, u)) / u)),
            nivel,
            agotado: s.paquetes === 0 && s.sueltas === 0,
          },
        ];
      }
      return [
        {
          productoId: p.id,
          presentacion: "unidad",
          cantidad: Math.max(1, objetivo - s.disponible),
          nivel,
          agotado: s.disponible === 0,
        },
      ];
    })
    .sort((a, b) => Number(b.agotado) - Number(a.agotado) || orden[a.nivel] - orden[b.nivel]);
}

/**
 * Cambiar el precio después de ver que el costo cambió (aviso de la compra).
 * El mayoreo tiene que seguir siendo más barato que el precio normal.
 */
export function cambiarPrecio(
  producto: Producto,
  presentacion: Presentacion,
  precio: number,
): Producto {
  if (presentacion === "paquete") {
    const f = producto.fraccionable;
    if (!f) throw new Error(`${producto.nombre} no se vende por caja`);
    if (f.mayoreoPaquete && f.mayoreoPaquete.precio >= precio) {
      throw new Error(
        `El mayoreo (Q ${f.mayoreoPaquete.precio.toFixed(2)}) debe quedar más barato que el precio. Cámbialo desde Editar producto.`,
      );
    }
    return { ...producto, fraccionable: { ...f, precioPaquete: precio } };
  }
  if (producto.mayoreo && producto.mayoreo.precio >= precio) {
    throw new Error(
      `El mayoreo (Q ${producto.mayoreo.precio.toFixed(2)}) debe quedar más barato que el precio. Cámbialo desde Editar producto.`,
    );
  }
  return { ...producto, precio };
}

/**
 * Todo lo que se le compra a un proveedor: lo que tiene a ese proveedor y lo que alguna vez se
 * le compró. Con el último costo que nos dio y cuándo, y lo que cobraron los demás.
 */
export function productosDeProveedor(
  proveedorId: string,
  productos: Producto[],
  compras: (Pick<Compra, "proveedorId" | "fecha"> & {
    lineas: Pick<LineaCompra, "productoId" | "presentacion" | "costoUnitario">[];
  })[],
  proveedores: Pick<Proveedor, "id" | "nombre">[],
  categorias: Categoria[],
): ProductoDeProveedor[] {
  const nombreDe = new Map(proveedores.map((p) => [p.id, p.nombre]));
  // Última compra de cada producto + presentación a cada proveedor.
  const ultima = new Map<string, { costo: number; fecha: string }>();
  for (const c of [...compras].sort((x, y) => x.fecha.localeCompare(y.fecha))) {
    for (const l of c.lineas) {
      ultima.set(`${l.productoId}|${l.presentacion}|${c.proveedorId}`, {
        costo: l.costoUnitario,
        fecha: c.fecha,
      });
    }
  }
  const lePedimos = new Set(
    compras.filter((c) => c.proveedorId === proveedorId).flatMap((c) => c.lineas),
  );
  const presentacionDe = (p: Producto): Presentacion => {
    const mias = [...lePedimos].filter((l) => l.productoId === p.id);
    const conFecha = mias
      .map((l) => ({ l, u: ultima.get(`${p.id}|${l.presentacion}|${proveedorId}`) }))
      .sort((x, y) => (y.u?.fecha ?? "").localeCompare(x.u?.fecha ?? ""));
    return conFecha[0]?.l.presentacion ?? (p.fraccionable ? "paquete" : "unidad");
  };
  const comprados = new Set([...lePedimos].map((l) => l.productoId));

  return productos
    .filter(
      (p) =>
        p.activo &&
        categorias.includes(p.categoria) &&
        (p.proveedorId === proveedorId || comprados.has(p.id)),
    )
    .map((p) => {
      const presentacion = presentacionDe(p);
      const mio = ultima.get(`${p.id}|${presentacion}|${proveedorId}`);
      const otros = [...ultima.entries()]
        .filter(([k]) => {
          const [pid, pres, prov] = k.split("|");
          return pid === p.id && pres === presentacion && prov !== proveedorId;
        })
        .map(([k, u]) => {
          const prov = k.split("|")[2]!;
          return { proveedorId: prov, proveedor: nombreDe.get(prov) ?? "Otro", ...u };
        })
        .sort((x, y) => y.fecha.localeCompare(x.fecha));
      const guardado = presentacion === "paquete" ? p.fraccionable?.costoPaquete : p.costo;
      return {
        productoId: p.id,
        nombre: p.nombre,
        codigo: p.codigo,
        presentacion,
        nombrePaquete: p.fraccionable?.nombrePaquete,
        ...(mio ? { costo: mio.costo, fecha: mio.fecha } : { costo: guardado }),
        nivel: nivelParaPedir(p),
        agotado: unidadesDisponibles(p.stock, p.fraccionable?.unidadesPorPaquete) <= 0,
        otros,
      };
    })
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}
