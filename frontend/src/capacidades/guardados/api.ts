import { enviarSinRespuesta, obtenerJson } from '../../comun/api';
import type { ListaDeGuardados, TipoDeGuardado } from './tipos';

const RUTA = '/api/guardados';

const COLECCION: Record<TipoDeGuardado, string> = {
  servicio: 'servicios',
  prestador: 'prestadores',
};

export function listarGuardados(): Promise<ListaDeGuardados> {
  return obtenerJson<ListaDeGuardados>(RUTA);
}

export function cambiarGuardado(
  tipo: TipoDeGuardado,
  id: number,
  accion: 'guardar' | 'quitar'
): Promise<void> {
  return enviarSinRespuesta(
    accion === 'guardar' ? 'PUT' : 'DELETE',
    `${RUTA}/${COLECCION[tipo]}/${id}`
  );
}
