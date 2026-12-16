/**
 * Solo se muestran fotos del propio sistema (`/api/imagenes/...`) o la vista previa de un archivo
 * elegido en el formulario (`blob:`). Cualquier otra dirección se ignora.
 */
export function imagenSegura(url: string | undefined): string | undefined {
  if (!url) return undefined;
  if (url.startsWith("/api/imagenes/") && !url.includes("..")) return url;
  if (url.startsWith("blob:")) return url;
  return undefined;
}
