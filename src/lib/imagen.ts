/** Fotos del propio sistema (`/api/imagenes/{id}`) o vista previa del archivo elegido (`blob:`). */
export const IMAGEN_PERMITIDA =
  /^(?:\/api\/imagenes\/[A-Za-z0-9-]+|blob:https?:\/\/[A-Za-z0-9.:-]+\/[A-Za-z0-9-]+)$/;

/**
 * Solo se muestran fotos del propio sistema o la vista previa de un archivo elegido en el
 * formulario. Cualquier otra dirección se ignora.
 */
export function imagenSegura(url: string | undefined): string | undefined {
  if (url && IMAGEN_PERMITIDA.test(url)) return url;
  return undefined;
}
