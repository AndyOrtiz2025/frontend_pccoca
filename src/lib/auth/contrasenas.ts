import "server-only";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

/**
 * Contraseñas cifradas mientras no hay backend (el backend usa BCrypt).
 * scrypt viene con Node: lento a propósito para que adivinar sea caro, con sal distinta por usuario.
 * Formato guardado: "scrypt$<sal>$<hash>" (base64).
 */
const PARAMS = { N: 16384, r: 8, p: 1 };
const LARGO = 64;

export function cifrarContrasena(contrasena: string): string {
  const sal = randomBytes(16);
  const hash = scryptSync(contrasena, sal, LARGO, PARAMS);
  return `scrypt$${sal.toString("base64")}$${hash.toString("base64")}`;
}

/** Compara en tiempo constante (no revela cuántas letras coinciden). */
export function verificarContrasena(contrasena: string, guardado: string): boolean {
  const [tipo, sal, hash] = guardado.split("$");
  if (tipo !== "scrypt" || !sal || !hash) return false;
  const esperado = Buffer.from(hash, "base64");
  const calculado = scryptSync(contrasena, Buffer.from(sal, "base64"), esperado.length, PARAMS);
  return calculado.length === esperado.length && timingSafeEqual(calculado, esperado);
}
