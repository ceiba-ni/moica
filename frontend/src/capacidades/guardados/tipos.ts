import type { PrestadorPublico, ResumenPublicoDeServicio } from '../busqueda/tipos';

export type TipoDeGuardado = 'servicio' | 'prestador';

/**
 * Lo que dejó de ser visible conserva su identificador y llega sin datos (`null`).
 * `undefined` solo existe en la caché: guardado ya confirmado cuyos datos aún no se releyeron.
 */
export interface ListaDeGuardados {
  servicios: {
    idServicioPublicado: number;
    servicio: ResumenPublicoDeServicio | null | undefined;
  }[];
  prestadores: { idPrestador: number; prestador: PrestadorPublico | null | undefined }[];
}
