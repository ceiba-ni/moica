/** La dirección que lleva el QR. Está impresa en constancias ya emitidas: no se puede cambiar. */
export const RUTA_COMPROBACION = '/verificar/:codigo?';

export function rutaDeComprobacion(codigo = ''): string {
  return codigo === '' ? '/verificar' : `/verificar/${encodeURIComponent(codigo)}`;
}
