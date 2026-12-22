import type { PrestadorPublico, ResumenPublicoDeServicio } from '../busqueda/tipos';

export type TipoDeGuardado = 'servicio' | 'prestador';

/** Lo que dejó de ser visible conserva su identificador y llega sin datos (`null`). */
export interface ListaDeGuardados {
  servicios: { idServicioPublicado: number; servicio: ResumenPublicoDeServicio | null }[];
  prestadores: { idPrestador: number; prestador: PrestadorPublico | null }[];
}
