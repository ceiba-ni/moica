import type { EstadoServicio } from './tipos';

export function nombreDelEstado(estado: EstadoServicio): string {
  return estado === 'ACTIVO' ? 'Activo' : 'Inactivo';
}
