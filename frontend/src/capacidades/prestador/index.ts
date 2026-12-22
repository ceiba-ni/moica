/**
 * Punto de entrada de la capacidad de prestador.
 *
 * Para enlazar sin cargar pantallas, el punto de entrada público es `./rutas`.
 */

export { default as PerfilPrestador } from './paginas/PerfilPrestador';
export { usePerfilPrestador } from './hooks/usePerfilPrestador';
export { RUTA_PRESTADOR } from './rutas';
export type { EstadoDisponibilidad, NivelVerificacion, TipoPrestador } from './tipos';
