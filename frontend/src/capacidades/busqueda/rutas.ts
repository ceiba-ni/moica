export const RUTA_EXPLORAR = '/explorar';
export const RUTA_DETALLE_SERVICIO = '/explorar/servicios/:idServicio';
export const RUTA_PRESTADOR_PUBLICO = '/explorar/prestadores/:idPrestador';

export function rutaDeDetalleDeServicio(idServicio: number): string {
  return `/explorar/servicios/${idServicio}`;
}

export function rutaDePrestadorPublico(idPrestador: number): string {
  return `/explorar/prestadores/${idPrestador}`;
}

/**
 * Explorar por una etiqueta desde la primera página, sin perder los demás filtros.
 *
 * @param busqueda la consulta de la que se venía, por ejemplo `?texto=laptops`
 */
export function rutaDeEtiqueta(etiqueta: string, busqueda = ''): string {
  const parametros = new URLSearchParams(busqueda);
  parametros.set('etiqueta', etiqueta);
  parametros.delete('pagina');
  return `${RUTA_EXPLORAR}?${parametros}`;
}
