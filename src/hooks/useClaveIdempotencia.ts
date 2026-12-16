"use client";
import { useState } from "react";
import { crearClaves } from "@/lib/clave-idempotencia";

/** Claves de un formulario que registra algo (venta, compra, devolución, abono, pago). */
export function useClaveIdempotencia() {
  const [claves] = useState(() => crearClaves());
  return claves;
}
