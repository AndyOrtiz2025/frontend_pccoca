import "server-only";
import type { Rol } from "@/lib/auth/roles";
import { almacen } from "@/lib/mocks/store";
import { nombrePaquete, pluralPaquete, sueltasCon } from "@/lib/presentacion";
import { centavos } from "@/lib/reglas/dinero";
import { nivelProducto, unidadesDisponibles } from "@/lib/reglas/inventario";
import { CATEGORIAS_DE, mesDe } from "@/lib/reglas/reportes";
import type { Producto } from "@/types/producto";
import type { Dueno } from "@/types/reporte";
import type { FilaInventario, Inventario } from "@/types/inventario";
import { SinPermisoError } from "@/lib/errores";

/** "3 cajas + 5 sueltas" en fraccionables (con el plural correcto del paquete). */
function detalleStock(p: Producto) {
  if (p.stock.tipo !== "fraccionable") return undefined;
  const nombre = nombrePaquete(p).toLowerCase();
  const { paquetes, sueltas } = p.stock;
  return `${paquetes} ${paquetes === 1 ? nombre : pluralPaquete(nombre).toLowerCase()} + ${sueltasCon(p, sueltas)}`;
}

/** Pantalla 28: cuánto hay, cuánto vale y qué se perdió este mes (Paola y Oscar, lo suyo). */
export async function obtenerInventario(rol: Rol, ahora = new Date()): Promise<Inventario> {
  if (rol !== "paola" && rol !== "oscar") throw new SinPermisoError();
  const dueno: Dueno = rol;
  const a = almacen();
  const cats = new Set(CATEGORIAS_DE[dueno]);
  const filas = a.productos
    .filter((p) => p.activo && cats.has(p.categoria))
    .map((p): FilaInventario => {
      const unidades = unidadesDisponibles(p.stock, p.fraccionable?.unidadesPorPaquete);
      return {
        productoId: p.id,
        codigo: p.codigo,
        nombre: p.nombre,
        categoria: p.categoria,
        unidades,
        detalle: detalleStock(p),
        nivel: nivelProducto(p),
        costo: p.costo,
        precio: p.precio,
        valorCosto: centavos(unidades * (p.costo ?? 0)),
        valorPrecio: centavos(unidades * p.precio),
      };
    })
    .sort((x, y) => x.nombre.localeCompare(y.nombre, "es"));

  const mes = mesDe(ahora);
  const porId = new Map(a.productos.map((p) => [p.id, p]));
  const lista = a.movimientos
    .filter((m) => m.tipo === "merma" && mesDe(m.fecha) === mes)
    .filter((m) => {
      const p = porId.get(m.productoId);
      return p && cats.has(p.categoria);
    })
    .sort((x, y) => y.fecha.localeCompare(x.fecha))
    .map((m) => {
      const p = porId.get(m.productoId)!;
      const precio = m.presentacion === "paquete" ? (p.fraccionable?.precioPaquete ?? 0) : p.precio;
      return {
        fecha: m.fecha,
        nombre: p.nombre,
        cantidad: m.cantidad,
        motivo: m.motivo,
        registradoPor: m.registradoPor,
        valor: centavos(precio * m.cantidad),
      };
    });

  return {
    dueno,
    filas,
    valorCosto: centavos(filas.reduce((t, f) => t + f.valorCosto, 0)),
    valorPrecio: centavos(filas.reduce((t, f) => t + f.valorPrecio, 0)),
    unidades: filas.reduce((t, f) => t + f.unidades, 0),
    conteo: {
      ok: filas.filter((f) => f.nivel === "ok").length,
      bajo: filas.filter((f) => f.nivel === "critico" && f.unidades > 0).length,
      agotado: filas.filter((f) => f.unidades <= 0).length,
    },
    sinCosto: filas.filter((f) => f.costo === undefined && f.unidades > 0).length,
    mermas: { lista, valor: centavos(lista.reduce((t, m) => t + m.valor, 0)) },
  };
}
