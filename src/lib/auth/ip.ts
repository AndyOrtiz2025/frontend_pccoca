/** IPv4 o IPv6: solo hex, ":" y ".". Evita usar basura que alguien escriba en la cabecera. */
const PATRON_IP = /^[0-9a-fA-F:.]{1,45}$/;

/**
 * IP de quien hace la petición, de `X-Forwarded-For`, para el límite de intentos. Se toma la
 * última de la lista: la agrega el servidor de confianza (Caddy) delante de Next; las primeras
 * las puede inventar cualquiera para brincarse el límite.
 */
export function ipDeLaCabecera(valor: string | null | undefined): string | null {
  const ultima = valor?.split(",").at(-1)?.trim();
  return ultima && PATRON_IP.test(ultima) ? ultima : null;
}
