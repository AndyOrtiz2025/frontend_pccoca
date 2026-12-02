"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Camera, Info, LoaderCircle, Save, Trash2, TrendingUp } from "lucide-react";
import {
  Button,
  Combobox,
  Field,
  Input,
  Modal,
  SegmentedControl,
  Select,
  Switch,
  Textarea,
  useToast,
} from "@/components/ui";
import { ImagenProducto } from "@/components/venta/ImagenProducto";
import { useErrorApi } from "@/hooks/useErrorApi";
import { cn } from "@/lib/cn";
import { formatQ } from "@/lib/format";
import { ErrorApi, pedirApi } from "@/lib/http";
import {
  adjetivoSuelto,
  capitalizar,
  conArticulo,
  concordar,
  NOMBRES_PAQUETE,
  NOMBRES_UNIDAD,
  pluralPaquete,
} from "@/lib/presentacion";
import { centavos } from "@/lib/reglas/dinero";
import { calcularMargen } from "@/lib/reglas/precios";
import { describirStock } from "@/lib/reglas/productos";
import { productoSchema } from "@/schemas/producto.schema";
import {
  type Categoria,
  ALERTA_SUGERIDA,
  ETIQUETA_CATEGORIA,
  type Producto,
  type ProductoParecido,
} from "@/types/producto";
import type { Proveedor } from "@/types/proveedor";

const MAX_FOTO = 2 * 1024 * 1024;
const OTRO = "__otro__";

type Errores = Record<string, string | undefined>;
type ComoSeCompra = "unidad" | "paquete";

/** "12.50" → 12.5 ; "" → undefined. */
function num(v: string): number | undefined {
  if (v.trim() === "") return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : NaN;
}
/** Deja solo dígitos y un punto decimal. */
const soloDinero = (v: string) => v.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");
const soloEntero = (v: string) => v.replace(/\D/g, "");
const txt = (n?: number) => (n === undefined ? "" : String(n));
/** El lector termina con Enter: en los campos de código no debe enviar el formulario. */
const sinEnter = (e: React.KeyboardEvent) => {
  if (e.key === "Enter") e.preventDefault();
};

/**
 * Pantalla 16: Nuevo / Editar producto.
 * 1. ¿Cómo lo compras? Por unidad, o en caja/bolsa/resma… con su costo.
 * 2. ¿A cuánto lo vendes? Por caja (con mayoreo por caja) y por unidad (con mayoreo por unidad).
 * El costo por unidad de los productos por caja lo calcula el sistema (caja de 12 a Q 18 → Q 1.50).
 * El stock de un producto existente no se edita aquí: se mueve con compras y mermas.
 */
export function ModalProducto({
  producto,
  categoria,
  proveedores,
  subcategorias,
  codigoSugerido,
  inicial,
  onCreado,
  onClose,
}: {
  producto: Producto | null;
  categoria: Categoria;
  proveedores: Proveedor[];
  subcategorias: string[];
  codigoSugerido: string;
  /** Producto nuevo que viene de un pedido: nombre y proveedor ya llenos. */
  inicial?: { nombre?: string; proveedorId?: string };
  /** Se llama con el id del producto recién creado. */
  onCreado?: (id: string) => void;
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const manejarError = useErrorApi();
  const p = producto;
  const f = p?.fraccionable;
  // Librería y Tecnología: hay productos que el negocio usa (hojas, cables, tinta…).
  const permiteConsumo = categoria !== "varios";
  const permiteMayoreo = categoria !== "tecnologia";

  // ─── Datos generales ───
  const [nombre, setNombre] = useState(p?.nombre ?? inicial?.nombre ?? "");
  const [codigo, setCodigo] = useState(p?.codigo ?? codigoSugerido);
  const [codigoBarras, setCodigoBarras] = useState(
    p && p.codigoBarras !== p.codigo ? p.codigoBarras : "",
  );
  const [subcategoria, setSubcategoria] = useState(p?.subcategoria ?? "");
  const [descripcion, setDescripcion] = useState(p?.descripcion ?? "");
  const [proveedorId, setProveedorId] = useState(p?.proveedorId ?? inicial?.proveedorId ?? "");

  // ─── ¿Cómo lo compras? ───
  const [comoSeCompra, setComoSeCompra] = useState<ComoSeCompra>(f ? "paquete" : "unidad");
  // Nuevo: se sugiere "Caja". Existente sin nombre guardado: "Paquete", como se muestra en todo
  // el sistema (si no, al guardar se cambiaría a "Caja" sin que Paola lo pidiera).
  const nombreInicial = f ? f.nombrePaquete || "Paquete" : "Caja";
  const esConocido = NOMBRES_PAQUETE.some((n) => n.singular === nombreInicial);
  const [nombreSel, setNombreSel] = useState(esConocido ? nombreInicial : OTRO);
  const [nombreOtro, setNombreOtro] = useState(esConocido ? "" : nombreInicial);
  const [unidadesPaquete, setUnidadesPaquete] = useState(txt(f?.unidadesPorPaquete));
  const [costoPaquete, setCostoPaquete] = useState(txt(f?.costoPaquete));
  const [costo, setCosto] = useState(txt(p?.costo));
  const [barrasCaja, setBarrasCaja] = useState(f?.codigoBarrasPaquete ?? "");

  // ─── ¿Cómo se vende suelto? (metro, yarda, pliego…) ───
  const unidadInicial = p?.nombreUnidad || "Unidad";
  const unidadConocida = NOMBRES_UNIDAD.some((n) => n.singular === unidadInicial);
  const [unidadSel, setUnidadSel] = useState(unidadConocida ? unidadInicial : OTRO);
  const [unidadOtra, setUnidadOtra] = useState(unidadConocida ? "" : unidadInicial);

  // ─── ¿A cuánto lo vendes? ───
  // ¿También se vende la caja completa? Lápices: sí. Resistol: no, solo se guarda en bodega.
  const [vendeCaja, setVendeCaja] = useState(f ? f.vendeCaja !== false : true);
  const [precioPaquete, setPrecioPaquete] = useState(
    f && f.vendeCaja !== false ? txt(f.precioPaquete) : "",
  );
  const [conMayoreoPaquete, setConMayoreoPaquete] = useState(!!f?.mayoreoPaquete);
  const [mayPaqPrecio, setMayPaqPrecio] = useState(txt(f?.mayoreoPaquete?.precio));
  const [mayPaqDesde, setMayPaqDesde] = useState(txt(f?.mayoreoPaquete?.desde));
  const [precio, setPrecio] = useState(txt(p?.precio));
  const [conMayoreo, setConMayoreo] = useState(!!p?.mayoreo);
  const [mayoreoPrecio, setMayoreoPrecio] = useState(txt(p?.mayoreo?.precio));
  const [mayoreoDesde, setMayoreoDesde] = useState(txt(p?.mayoreo?.desde));
  const [consumoInterno, setConsumoInterno] = useState(p?.aplicaConsumoInterno ?? false);

  // ─── Stock ───
  const [stockInicial, setStockInicial] = useState("");
  const [sueltas, setSueltas] = useState("");
  // Semáforo, en unidades: lo define Paola u Oscar (al crear se sugiere bajo 7 y medio 20).
  const [alertaBajo, setAlertaBajo] = useState(txt((p?.alerta ?? ALERTA_SUGERIDA).bajo));
  const [alertaMedio, setAlertaMedio] = useState(txt((p?.alerta ?? ALERTA_SUGERIDA).medio));

  // ─── Foto ───
  const [foto, setFoto] = useState<File | null>(null);
  const [quitarFoto, setQuitarFoto] = useState(false);
  const inputFoto = useRef<HTMLInputElement>(null);
  const urlFoto = useMemo(() => (foto ? URL.createObjectURL(foto) : null), [foto]);
  useEffect(
    () => () => {
      if (urlFoto) URL.revokeObjectURL(urlFoto);
    },
    [urlFoto],
  );
  const vistaPrevia = urlFoto ?? (quitarFoto ? undefined : p?.imagenUrl);

  const [errores, setErrores] = useState<Errores>({});
  const [parecidos, setParecidos] = useState<ProductoParecido[] | null>(null);
  const [guardando, setGuardando] = useState(false);
  const limpiar = (campo: string) => setErrores((e) => ({ ...e, [campo]: undefined }));
  const error = (k: string) => errores[k];

  // ─── Cálculos al momento ───
  const porPaquete = comoSeCompra === "paquete";
  const cajaALaVenta = porPaquete && vendeCaja;
  const nombrePaq = (nombreSel === OTRO ? nombreOtro.trim() : nombreSel) || "Paquete";
  const paq = nombrePaq.toLowerCase();
  const paqs = pluralPaquete(nombrePaq).toLowerCase();
  // "¿También vendes la caja completa?" / "¿También vendes el rollo completo?"
  const preguntaCaja = `¿También vendes ${conArticulo(nombrePaq)} ${concordar("complet", nombrePaq)}?`;
  const nombreUni = (unidadSel === OTRO ? unidadOtra.trim() : unidadSel) || "Unidad";
  const esUnidad = nombreUni.toLowerCase() === "unidad";
  const u = nombreUni.toLowerCase();
  const us = pluralPaquete(nombreUni).toLowerCase();
  const Us = pluralPaquete(nombreUni);
  const sueltosTxt = adjetivoSuelto(nombreUni, 2);
  const unidades = num(unidadesPaquete);
  const costoUnidad =
    porPaquete && unidades && unidades > 0 && num(costoPaquete) !== undefined
      ? centavos((num(costoPaquete) ?? 0) / unidades)
      : num(costo);
  const margenPaquete = cajaALaVenta
    ? calcularMargen(num(precioPaquete) ?? 0, num(costoPaquete))
    : null;
  const margenMayPaq =
    cajaALaVenta && conMayoreoPaquete
      ? calcularMargen(num(mayPaqPrecio) ?? 0, num(costoPaquete))
      : null;
  const margenUnidad = calcularMargen(num(precio) ?? 0, costoUnidad);
  const margenMayUnidad = conMayoreo ? calcularMargen(num(mayoreoPrecio) ?? 0, costoUnidad) : null;
  // Si sueltas salen más baratas que la caja, nadie compraría la caja.
  const sueltasMasBaratas =
    cajaALaVenta &&
    unidades &&
    num(precio) &&
    num(precioPaquete) &&
    (num(precio) ?? 0) * unidades < (num(precioPaquete) ?? 0)
      ? centavos((num(precio) ?? 0) * unidades)
      : null;
  // Corregir unidades por paquete solo si todo está en paquetes cerrados.
  const puedeCambiarUnidades = !p || (p.stock.tipo === "fraccionable" && p.stock.sueltas === 0);

  function elegirFoto(archivo?: File) {
    if (!archivo) return;
    if (archivo.size > MAX_FOTO) {
      return setErrores((e) => ({ ...e, foto: "La foto pesa más de 2 MB" }));
    }
    if (!/\.(jpe?g|png|webp)$/i.test(archivo.name)) {
      return setErrores((e) => ({ ...e, foto: "Solo JPG, PNG o WebP" }));
    }
    limpiar("foto");
    setFoto(archivo);
    setQuitarFoto(false);
  }

  function quitar() {
    setFoto(null);
    setQuitarFoto(true);
    if (inputFoto.current) inputFoto.current.value = "";
  }

  async function guardar(e?: FormEvent, confirmado = false) {
    e?.preventDefault();
    const datos = {
      nombre,
      codigo,
      codigoBarras: codigoBarras.trim() || undefined,
      categoria,
      subcategoria: subcategoria.trim() || undefined,
      descripcion: descripcion.trim() || undefined,
      nombreUnidad: esUnidad ? undefined : nombreUni,
      precio: num(precio) ?? NaN,
      // En productos por paquete el servidor calcula el costo por unidad desde el paquete.
      costo: porPaquete ? undefined : num(costo),
      mayoreo:
        permiteMayoreo && conMayoreo
          ? { desde: num(mayoreoDesde) ?? NaN, precio: num(mayoreoPrecio) ?? NaN }
          : undefined,
      aplicaConsumoInterno: permiteConsumo && consumoInterno,
      fraccionable: porPaquete
        ? {
            unidadesPorPaquete: num(unidadesPaquete) ?? NaN,
            nombrePaquete: nombreSel === OTRO ? nombreOtro.trim() : nombreSel,
            vendeCaja,
            precioPaquete: vendeCaja ? (num(precioPaquete) ?? NaN) : undefined,
            costoPaquete: num(costoPaquete),
            codigoBarrasPaquete: (vendeCaja && barrasCaja.trim()) || undefined,
            mayoreoPaquete:
              permiteMayoreo && vendeCaja && conMayoreoPaquete
                ? { desde: num(mayPaqDesde) ?? NaN, precio: num(mayPaqPrecio) ?? NaN }
                : undefined,
          }
        : undefined,
      stockInicial: p ? 0 : (num(stockInicial) ?? 0),
      sueltasIniciales: !p && porPaquete ? num(sueltas) : undefined,
      alerta: { bajo: num(alertaBajo) ?? NaN, medio: num(alertaMedio) ?? NaN },
      proveedorId: proveedorId || undefined,
    };
    const r = productoSchema.safeParse(datos);
    if (!r.success) {
      const nuevos: Errores = {};
      for (const issue of r.error.issues) nuevos[issue.path.join(".")] ??= issue.message;
      setErrores(nuevos);
      return;
    }
    const form = new FormData();
    form.set("datos", JSON.stringify(r.data));
    if (foto) form.set("foto", foto);
    else if (quitarFoto && p) form.set("quitarFoto", "1");

    setGuardando(true);
    setParecidos(null);
    // "Sí, es otro producto": se guarda aunque el nombre se parezca a uno que ya existe.
    const extra = confirmado ? "?confirmado=1" : "";
    try {
      if (p) await pedirApi("PATCH", `/api/productos/${encodeURIComponent(p.id)}${extra}`, form);
      else {
        const creado = await pedirApi<{ id: string }>("POST", `/api/productos${extra}`, form);
        onCreado?.(creado.id);
      }
      toast(
        p ? "Cambios guardados" : `${r.data.nombre} agregado a ${ETIQUETA_CATEGORIA[categoria]}`,
        "success",
      );
      onClose();
      router.refresh();
    } catch (err) {
      if (err instanceof ErrorApi && Array.isArray(err.datos?.parecidos)) {
        setParecidos(err.datos.parecidos as ProductoParecido[]);
      } else if (err instanceof ErrorApi && [400, 409, 413].includes(err.status)) {
        setErrores({ general: err.message });
      } else manejarError(err);
    } finally {
      setGuardando(false);
    }
  }

  // Semáforo: lo mismo al crear, al crear desde un pedido y al editar.
  const camposAlerta = (
    <CamposAlerta
      bajo={alertaBajo}
      medio={alertaMedio}
      onBajo={(v) => {
        setAlertaBajo(v);
        limpiar("alerta.bajo");
      }}
      onMedio={(v) => {
        setAlertaMedio(v);
        limpiar("alerta.medio");
      }}
      errorBajo={error("alerta.bajo")}
      errorMedio={error("alerta.medio")}
      unidades={us}
    />
  );

  return (
    <Modal
      open
      onClose={onClose}
      title={p ? "Editar producto" : "Nuevo producto"}
      subtitle={p ? `${p.nombre} · ${p.codigo}` : ETIQUETA_CATEGORIA[categoria]}
      size="lg"
      variante="destacado"
      footer={
        parecidos ? (
          <div role="alert" className="flex w-full flex-col gap-3">
            <div className="flex items-start gap-2 rounded-md bg-stock-low-bg px-3 py-2.5 text-small text-stock-low-text">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <div className="min-w-0">
                <p className="font-semibold">
                  {parecidos[0]?.igual
                    ? "Ya existe un producto con ese nombre"
                    : "Hay productos con un nombre parecido"}
                </p>
                <ul className="mt-1 flex flex-col gap-0.5">
                  {parecidos.map((x) => (
                    <li key={x.id}>
                      {x.nombre} · {x.codigo}
                      {!x.activo && " · desactivado (puedes reactivarlo en la pestaña Inactivos)"}
                    </li>
                  ))}
                </ul>
                <p className="mt-1">¿Es el mismo? Si es otro producto, puedes guardarlo igual.</p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setParecidos(null)}>
                Revisar
              </Button>
              <Button onClick={() => guardar(undefined, true)} disabled={guardando}>
                {guardando ? <LoaderCircle className="animate-spin" /> : <Save />}
                Sí, es otro producto
              </Button>
            </div>
          </div>
        ) : (
          <>
            {errores.general && (
              <p role="alert" className="mr-auto text-small text-stock-out">
                {errores.general}
              </p>
            )}
            <Button variant="secondary" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" form="form-producto" disabled={guardando}>
              {guardando ? <LoaderCircle className="animate-spin" /> : <Save />}
              {p ? "Guardar cambios" : "Agregar producto"}
            </Button>
          </>
        )
      }
    >
      <form
        id="form-producto"
        onSubmit={guardar}
        noValidate
        className="grid gap-x-6 gap-y-4 md:grid-cols-2"
      >
        {/* ─── Columna izquierda: foto y datos ─── */}
        <div className="flex flex-col gap-4">
          <div>
            <p className="mb-1.5 text-small font-medium text-ink">Foto (opcional)</p>
            <div className="flex items-center gap-4">
              <ImagenProducto
                categoria={categoria}
                nombre={nombre || "Producto"}
                imagenUrl={vistaPrevia}
                className="size-24 shrink-0 rounded-md border border-gray-200"
              />
              <div className="flex flex-col items-start gap-1.5">
                <input
                  ref={inputFoto}
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp"
                  className="sr-only"
                  aria-label="Subir foto del producto"
                  onChange={(e) => elegirFoto(e.target.files?.[0])}
                />
                <Button type="button" variant="outline" onClick={() => inputFoto.current?.click()}>
                  <Camera /> {vistaPrevia ? "Cambiar foto" : "Subir foto"}
                </Button>
                {vistaPrevia && (
                  <button
                    type="button"
                    onClick={quitar}
                    className="inline-flex items-center gap-1 text-small font-semibold text-stock-out hover:underline"
                  >
                    <Trash2 className="size-3.5" /> Quitar foto
                  </button>
                )}
                <p className="text-badge text-ink-muted">JPG, PNG o WebP · máx. 2 MB</p>
              </div>
            </div>
            {error("foto") && (
              <p role="alert" className="mt-1 text-small text-stock-out">
                {error("foto")}
              </p>
            )}
          </div>

          <Field label="Nombre del producto" error={error("nombre")}>
            {(id, d) => (
              <Input
                id={id}
                aria-describedby={d}
                autoFocus={!p}
                maxLength={120}
                placeholder="Ej. Lápiz Mongol No. 2"
                value={nombre}
                onChange={(e) => {
                  setNombre(e.target.value);
                  limpiar("nombre");
                }}
              />
            )}
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field
              label="Código"
              error={error("codigo")}
              hint={p ? undefined : "Sugerido automáticamente"}
            >
              {(id, d) => (
                <Input
                  id={id}
                  aria-describedby={d}
                  className="font-mono uppercase"
                  maxLength={8}
                  value={codigo}
                  onChange={(e) => {
                    setCodigo(e.target.value.toUpperCase());
                    limpiar("codigo");
                  }}
                />
              )}
            </Field>
            <Field
              label="Código de barras"
              error={error("codigoBarras")}
              hint="Vacío: se usa el código. Puedes escanearlo aquí."
            >
              {(id, d) => (
                <Input
                  id={id}
                  aria-describedby={d}
                  className="font-mono"
                  maxLength={32}
                  placeholder={codigo}
                  value={codigoBarras}
                  onChange={(e) => {
                    setCodigoBarras(e.target.value.replace(/[^A-Za-z0-9-]/g, ""));
                    limpiar("codigoBarras");
                  }}
                  onKeyDown={sinEnter}
                />
              )}
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Subcategoría" error={error("subcategoria")}>
              {(id, d) => (
                <Combobox
                  id={id}
                  aria-describedby={d}
                  maxLength={60}
                  placeholder="Ej. Escritura"
                  opciones={subcategorias}
                  value={subcategoria}
                  onChange={setSubcategoria}
                />
              )}
            </Field>
            <Field label="Proveedor">
              {(id) => (
                <Select
                  id={id}
                  value={proveedorId}
                  onChange={(e) => setProveedorId(e.target.value)}
                >
                  <option value="">Sin proveedor</option>
                  {proveedores.map((pr) => (
                    <option key={pr.id} value={pr.id}>
                      {pr.nombre}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>

          <Field label="Descripción (opcional)" error={error("descripcion")}>
            {(id, d) => (
              <Textarea
                id={id}
                aria-describedby={d}
                rows={2}
                maxLength={500}
                placeholder="Detalles que ayuden a reconocerlo"
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
              />
            )}
          </Field>

          {permiteConsumo && (
            <Bloque
              titulo="Uso interno del negocio"
              accion={
                <Switch
                  checked={consumoInterno}
                  onChange={setConsumoInterno}
                  label={consumoInterno ? "Sí" : "No"}
                />
              }
            >
              <p className="text-small text-ink-muted">
                Permite registrarlo como Consumo interno (ej. hojas para la impresora).
              </p>
            </Bloque>
          )}
        </div>

        {/* ─── Columna derecha: compra, venta y stock ─── */}
        <div className="flex flex-col gap-4">
          <Bloque titulo="1 · ¿Cómo lo compras?">
            {p ? (
              <p className="mb-3 text-small text-ink-muted">
                {porPaquete ? `Se compra por ${paq}.` : `Se compra por ${u}.`} Esto no se cambia
                después de crearlo.
              </p>
            ) : (
              <SegmentedControl
                ariaLabel="Cómo se compra"
                options={[
                  { value: "unidad", label: "Por unidad" },
                  { value: "paquete", label: "En caja o paquete" },
                ]}
                value={comoSeCompra}
                onChange={setComoSeCompra}
                className="mb-3 w-full"
              />
            )}

            {porPaquete ? (
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-2 gap-3">
                  <Field label="¿Cómo se llama?" error={error("fraccionable.nombrePaquete")}>
                    {(id, d) => (
                      <Select
                        id={id}
                        aria-describedby={d}
                        value={nombreSel}
                        onChange={(e) => {
                          setNombreSel(e.target.value);
                          limpiar("fraccionable.nombrePaquete");
                        }}
                      >
                        {NOMBRES_PAQUETE.map((n) => (
                          <option key={n.singular} value={n.singular}>
                            {n.singular}
                          </option>
                        ))}
                        <option value={OTRO}>Otro…</option>
                      </Select>
                    )}
                  </Field>
                  <Field
                    label={`${Us} por ${paq}`}
                    error={error("fraccionable.unidadesPorPaquete")}
                  >
                    {(id, d) => (
                      <Input
                        id={id}
                        aria-describedby={d}
                        inputMode="numeric"
                        maxLength={5}
                        disabled={!puedeCambiarUnidades}
                        placeholder="Ej. 12"
                        value={unidadesPaquete}
                        onChange={(e) => {
                          setUnidadesPaquete(soloEntero(e.target.value));
                          limpiar("fraccionable.unidadesPorPaquete");
                        }}
                      />
                    )}
                  </Field>
                </div>
                {nombreSel === OTRO && (
                  <Field label="Nombre del paquete" error={error("fraccionable.nombrePaquete")}>
                    {(id, d) => (
                      <Input
                        id={id}
                        aria-describedby={d}
                        maxLength={20}
                        placeholder="Ej. Cubeta, Cartón, Tira"
                        value={nombreOtro}
                        onChange={(e) => {
                          setNombreOtro(e.target.value.replace(/[^\p{L} ]/gu, ""));
                          limpiar("fraccionable.nombrePaquete");
                        }}
                      />
                    )}
                  </Field>
                )}
                {p && !puedeCambiarUnidades && (
                  <p className="text-small text-ink-muted">
                    Hay {us} {sueltosTxt}: los {us} por {paq} solo se corrigen cuando no queda nada
                    suelto.
                  </p>
                )}
                <div className="grid grid-cols-2 items-end gap-3">
                  <CampoDinero
                    label={`Costo por ${paq}`}
                    valor={costoPaquete}
                    error={error("fraccionable.costoPaquete")}
                    onChange={setCostoPaquete}
                  />
                  <div className="bg-gray-50 rounded-md px-3 py-2 text-small">
                    <p className="text-ink-muted">Costo por {u}</p>
                    <p className="font-semibold text-ink-strong tabular">
                      {costoUnidad === undefined || Number.isNaN(costoUnidad)
                        ? "—"
                        : formatQ(costoUnidad)}{" "}
                      <span className="font-normal text-ink-muted">calculado</span>
                    </p>
                  </div>
                </div>
                {vendeCaja && (
                  <Field
                    label={`Código de barras por ${paq} (opcional)`}
                    error={error("fraccionable.codigoBarrasPaquete")}
                    hint={`Al escanearlo se vende 1 ${paq}. Puedes escanear el del fabricante.`}
                  >
                    {(id, d) => (
                      <div className="flex gap-2">
                        <Input
                          id={id}
                          aria-describedby={d}
                          className="font-mono"
                          maxLength={32}
                          placeholder="Sin código"
                          value={barrasCaja}
                          onChange={(e) => {
                            setBarrasCaja(e.target.value.replace(/[^A-Za-z0-9-]/g, ""));
                            limpiar("fraccionable.codigoBarrasPaquete");
                          }}
                          onKeyDown={sinEnter}
                        />
                        {!barrasCaja && (
                          <Button
                            type="button"
                            variant="outline"
                            className="shrink-0"
                            onClick={() => setBarrasCaja(`${codigo}-P`)}
                          >
                            Usar {codigo}-P
                          </Button>
                        )}
                      </div>
                    )}
                  </Field>
                )}
              </div>
            ) : (
              <CampoDinero
                label={`Costo de compra por ${u}`}
                valor={costo}
                error={error("costo")}
                onChange={(v) => {
                  setCosto(v);
                  limpiar("costo");
                }}
              />
            )}
          </Bloque>

          <Bloque titulo="2 · ¿A cuánto lo vendes?">
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-3">
                <Field
                  label={porPaquete ? "Lo suelto se vende por" : "Se vende por"}
                  error={unidadSel === OTRO ? undefined : error("nombreUnidad")}
                  hint={esUnidad ? undefined : `Ventas y stock dirán "${us}"`}
                >
                  {(id, d) => (
                    <Select
                      id={id}
                      aria-describedby={d}
                      value={unidadSel}
                      onChange={(e) => {
                        setUnidadSel(e.target.value);
                        limpiar("nombreUnidad");
                      }}
                    >
                      {NOMBRES_UNIDAD.map((n) => (
                        <option key={n.singular} value={n.singular}>
                          {n.singular}
                        </option>
                      ))}
                      <option value={OTRO}>Otro…</option>
                    </Select>
                  )}
                </Field>
                {unidadSel === OTRO && (
                  <Field label="Nombre de la unidad" error={error("nombreUnidad")}>
                    {(id, d) => (
                      <Input
                        id={id}
                        aria-describedby={d}
                        maxLength={20}
                        placeholder="Ej. Vara, Galón"
                        value={unidadOtra}
                        onChange={(e) => {
                          setUnidadOtra(e.target.value.replace(/[^\p{L} ]/gu, ""));
                          limpiar("nombreUnidad");
                        }}
                      />
                    )}
                  </Field>
                )}
              </div>
              {porPaquete && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-small font-medium text-ink">{preguntaCaja}</span>
                  <SegmentedControl
                    ariaLabel={preguntaCaja}
                    options={[
                      { value: "si", label: `Sí, también ${conArticulo(nombrePaq)}` },
                      { value: "no", label: `No, solo por ${u}` },
                    ]}
                    value={vendeCaja ? "si" : "no"}
                    onChange={(v) => {
                      setVendeCaja(v === "si");
                      limpiar("fraccionable.precioPaquete");
                    }}
                    className="w-full"
                  />
                  {!vendeCaja && (
                    <p className="text-small text-ink-muted">
                      {capitalizar(conArticulo(nombrePaq, true))} se guardan{" "}
                      {concordar("cerrad", nombrePaq, true)} en bodega y se abren para vender por{" "}
                      {u}.
                    </p>
                  )}
                </div>
              )}
              {cajaALaVenta && (
                <div className="flex flex-col gap-2.5">
                  <CampoDinero
                    label={`Precio por ${paq}`}
                    valor={precioPaquete}
                    error={error("fraccionable.precioPaquete")}
                    onChange={(v) => {
                      setPrecioPaquete(v);
                      limpiar("fraccionable.precioPaquete");
                    }}
                  />
                  <Margen margen={margenPaquete} etiqueta={`Por ${paq}`} />
                  {permiteMayoreo && (
                    <Mayoreo
                      titulo={`Mayoreo por ${paq}`}
                      activo={conMayoreoPaquete}
                      onActivo={setConMayoreoPaquete}
                      precio={mayPaqPrecio}
                      onPrecio={(v) => {
                        setMayPaqPrecio(v);
                        limpiar("fraccionable.mayoreoPaquete.precio");
                      }}
                      desde={mayPaqDesde}
                      onDesde={(v) => {
                        setMayPaqDesde(v);
                        limpiar("fraccionable.mayoreoPaquete.desde");
                      }}
                      unidad={paqs}
                      errorPrecio={error("fraccionable.mayoreoPaquete.precio")}
                      errorDesde={error("fraccionable.mayoreoPaquete.desde")}
                      margen={margenMayPaq}
                    />
                  )}
                </div>
              )}

              <div
                className={cn(
                  "flex flex-col gap-2.5",
                  cajaALaVenta && "border-t border-gray-200 pt-4",
                )}
              >
                <CampoDinero
                  label={
                    !esUnidad
                      ? `Precio por ${u}`
                      : porPaquete
                        ? "Precio por unidad suelta"
                        : "Precio de venta"
                  }
                  valor={precio}
                  error={error("precio")}
                  onChange={(v) => {
                    setPrecio(v);
                    limpiar("precio");
                  }}
                />
                <Margen margen={margenUnidad} etiqueta={`Por ${u}`} />
                {sueltasMasBaratas !== null && (
                  <p className="flex items-start gap-1.5 text-small text-stock-low-text">
                    <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                    {unidades} {esUnidad ? "sueltas" : us} suman {formatQ(sueltasMasBaratas)}: sale
                    más barato que comprar por {paq}.
                  </p>
                )}
                {permiteMayoreo && (
                  <Mayoreo
                    titulo={`Mayoreo por ${u}`}
                    activo={conMayoreo}
                    onActivo={setConMayoreo}
                    precio={mayoreoPrecio}
                    onPrecio={(v) => {
                      setMayoreoPrecio(v);
                      limpiar("mayoreo.precio");
                    }}
                    desde={mayoreoDesde}
                    onDesde={(v) => {
                      setMayoreoDesde(v);
                      limpiar("mayoreo.desde");
                    }}
                    unidad={us}
                    errorPrecio={error("mayoreo.precio")}
                    errorDesde={error("mayoreo.desde")}
                    margen={margenMayUnidad}
                  />
                )}
              </div>
            </div>
          </Bloque>

          <Bloque titulo="3 · Stock">
            {p ? (
              <div className="flex flex-col gap-3">
                <p className="bg-gray-50 flex items-start gap-2 rounded-md px-3 py-2 text-small text-ink-muted">
                  <Info className="mt-0.5 size-4 shrink-0" />
                  <span>
                    Hay <strong className="text-ink-strong">{describirStock(p)}</strong>. El stock
                    se mueve con compras y mermas, no desde aquí.
                  </span>
                </p>
                {camposAlerta}
              </div>
            ) : inicial ? (
              <div className="flex flex-col gap-3">
                <p className="bg-gray-50 flex items-start gap-2 rounded-md px-3 py-2 text-small text-ink-muted">
                  <Info className="mt-0.5 size-4 shrink-0" />
                  <span>
                    Se crea con stock 0: lo que vino se suma cuando guardes la revisión del pedido.
                  </span>
                </p>
                {camposAlerta}
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-2 gap-3">
                  <CampoEntero
                    label={
                      porPaquete
                        ? vendeCaja
                          ? `${pluralPaquete(nombrePaq)} sin abrir`
                          : `${pluralPaquete(nombrePaq)} en bodega`
                        : esUnidad
                          ? "Stock inicial"
                          : `Stock inicial (${us})`
                    }
                    valor={stockInicial}
                    error={error("stockInicial")}
                    onChange={setStockInicial}
                  />
                  {porPaquete && (
                    <CampoEntero
                      label={
                        !vendeCaja
                          ? `${Us} a la venta`
                          : esUnidad
                            ? "Unidades sueltas"
                            : `${Us} ${sueltosTxt}`
                      }
                      valor={sueltas}
                      error={error("sueltasIniciales")}
                      onChange={setSueltas}
                    />
                  )}
                </div>
                {camposAlerta}
              </div>
            )}
          </Bloque>
        </div>
      </form>
    </Modal>
  );
}

/**
 * ¿Cuándo te aviso? Paola u Oscar ponen desde cuántas unidades el semáforo es bajo (rojo) y
 * medio (naranja); arriba de eso es alto (verde).
 */
function CamposAlerta({
  bajo,
  medio,
  onBajo,
  onMedio,
  errorBajo,
  errorMedio,
  unidades,
}: {
  bajo: string;
  medio: string;
  onBajo: (v: string) => void;
  onMedio: (v: string) => void;
  errorBajo?: string;
  errorMedio?: string;
  unidades: string;
}) {
  const fila = "grid grid-cols-[1fr_96px] items-center gap-2";
  const punto = "inline-block size-2.5 shrink-0 rounded-full";
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-small font-medium text-ink">¿Cuándo te aviso?</legend>
      <label className={fila}>
        <span className="flex items-center gap-2 text-small text-ink">
          <span aria-hidden className={cn(punto, "bg-stock-out")} />
          Stock bajo: con estas {unidades} o menos
        </span>
        <Input
          aria-label="Stock bajo"
          inputMode="numeric"
          maxLength={6}
          value={bajo}
          invalid={!!errorBajo}
          onChange={(e) => onBajo(soloEntero(e.target.value))}
          className="tabular"
        />
      </label>
      <label className={fila}>
        <span className="flex items-center gap-2 text-small text-ink">
          <span aria-hidden className={cn(punto, "bg-stock-low")} />
          Stock medio: con estas {unidades} o menos
        </span>
        <Input
          aria-label="Stock medio"
          inputMode="numeric"
          maxLength={6}
          value={medio}
          invalid={!!errorMedio}
          onChange={(e) => onMedio(soloEntero(e.target.value))}
          className="tabular"
        />
      </label>
      <p className="flex items-center gap-2 text-small text-ink-muted">
        <span aria-hidden className={cn(punto, "bg-stock-ok")} />
        Stock alto: más de {medio || "…"} {unidades}
      </p>
      {(errorBajo || errorMedio) && (
        <p role="alert" className="text-small text-stock-out">
          {errorBajo ?? errorMedio}
        </p>
      )}
    </fieldset>
  );
}

function Bloque({
  titulo,
  accion,
  children,
}: {
  titulo: string;
  accion?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-md border border-gray-200 p-3.5">
      <div className="mb-2.5 flex items-center justify-between gap-3">
        <h3 className="text-overline font-semibold tracking-wider text-ink-muted uppercase">
          {titulo}
        </h3>
        {accion}
      </div>
      {children}
    </section>
  );
}

/** Mayoreo de una presentación: "precio" a partir de "desde" unidades/cajas/bolsas. */
function Mayoreo({
  titulo,
  activo,
  onActivo,
  precio,
  onPrecio,
  desde,
  onDesde,
  unidad,
  errorPrecio,
  errorDesde,
  margen,
}: {
  titulo: string;
  activo: boolean;
  onActivo: (v: boolean) => void;
  precio: string;
  onPrecio: (v: string) => void;
  desde: string;
  onDesde: (v: string) => void;
  unidad: string;
  errorPrecio?: string;
  errorDesde?: string;
  margen: { ganancia: number; porcentaje: number } | null;
}) {
  return (
    <div className="rounded-md bg-gold-100/50 p-3">
      <div className="flex items-center justify-between gap-3">
        <span className="text-small font-semibold text-ink-strong">{titulo}</span>
        <Switch checked={activo} onChange={onActivo} label={activo ? "Sí" : "No"} />
      </div>
      {activo && (
        <div className="mt-2.5 flex flex-col gap-2.5">
          <div className="grid grid-cols-2 gap-3">
            <CampoDinero
              label="Precio mayoreo"
              valor={precio}
              error={errorPrecio}
              onChange={onPrecio}
            />
            <Field label={`A partir de (${unidad})`} error={errorDesde}>
              {(id, d) => (
                <Input
                  id={id}
                  aria-describedby={d}
                  inputMode="numeric"
                  maxLength={5}
                  placeholder="Ej. 5"
                  value={desde}
                  onChange={(e) => onDesde(soloEntero(e.target.value))}
                />
              )}
            </Field>
          </div>
          {margen && <Margen margen={margen} etiqueta="Mayoreo" />}
        </div>
      )}
    </div>
  );
}

function CampoDinero({
  label,
  valor,
  error,
  onChange,
}: {
  label: string;
  valor: string;
  error?: string;
  onChange: (v: string) => void;
}) {
  return (
    <Field label={`${label} (Q)`} error={error}>
      {(id, d) => (
        <Input
          id={id}
          aria-describedby={d}
          inputMode="decimal"
          placeholder="0.00"
          value={valor}
          onChange={(e) => onChange(soloDinero(e.target.value))}
        />
      )}
    </Field>
  );
}

function CampoEntero({
  label,
  valor,
  error,
  onChange,
  placeholder = "0",
  hint,
}: {
  label: string;
  valor: string;
  error?: string;
  onChange: (v: string) => void;
  placeholder?: string;
  hint?: string;
}) {
  return (
    <Field label={label} error={error} hint={hint}>
      {(id, d) => (
        <Input
          id={id}
          aria-describedby={d}
          inputMode="numeric"
          // Hasta 100,000: más que eso es un error de dedo.
          maxLength={6}
          placeholder={placeholder}
          value={valor}
          onChange={(e) => onChange(soloEntero(e.target.value))}
        />
      )}
    </Field>
  );
}

function Margen({
  margen,
  etiqueta = "Ganancia",
}: {
  margen: { ganancia: number; porcentaje: number } | null;
  etiqueta?: string;
}) {
  if (!margen) return null;
  const perdida = margen.ganancia < 0;
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 rounded-md px-3 py-1.5 text-small",
        perdida ? "bg-stock-out-bg text-stock-out-text" : "bg-stock-ok-bg text-stock-ok-text",
      )}
    >
      <span className="flex items-center gap-1.5 whitespace-nowrap">
        <TrendingUp className="size-4 shrink-0" />
        {etiqueta}:{" "}
        <strong className="tabular">
          {perdida ? "−" : "+"}
          {formatQ(Math.abs(margen.ganancia))}
        </strong>
      </span>
      <strong className="whitespace-nowrap tabular">
        {perdida ? "¡Bajo el costo!" : `${margen.porcentaje}% de utilidad`}
      </strong>
    </div>
  );
}
