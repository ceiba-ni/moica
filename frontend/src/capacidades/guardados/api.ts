import { enviarSinRespuesta, obtenerJson } from '../../comun/api';
import type { ListaDeGuardados, TipoDeGuardado } from './tipos';

const RUTA = '/api/guardados';

const COLECCION: Record<TipoDeGuardado, string> = {
  servicio: 'servicios',
  prestador: 'prestadores',
};

/** La cuenta para la que se cree actuar; el servidor rechaza si la cookie ya es de otra. */
function cuentaEsperada(idUsuario: number) {
  return { 'X-Moica-Cuenta': String(idUsuario) };
}

export function listarGuardados(idUsuario: number): Promise<ListaDeGuardados> {
  return obtenerJson<ListaDeGuardados>(RUTA, cuentaEsperada(idUsuario));
}

export function cambiarGuardado(
  idUsuario: number,
  tipo: TipoDeGuardado,
  id: number,
  accion: 'guardar' | 'quitar'
): Promise<void> {
  return enviarSinRespuesta(
    accion === 'guardar' ? 'PUT' : 'DELETE',
    `${RUTA}/${COLECCION[tipo]}/${id}`,
    undefined,
    cuentaEsperada(idUsuario)
  );
}
