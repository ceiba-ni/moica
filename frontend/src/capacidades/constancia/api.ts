import { ErrorDeApi, obtenerArchivo, obtenerJson, type ArchivoRecibido } from '../../comun/api';
import type { AcuerdoDeUnCodigo, CodigoReconocido } from './tipos';

/** El PDF con lo acordado en una solicitud. El servidor solo lo entrega a sus dos participantes. */
export function obtenerConstancia(idSolicitud: number): Promise<ArchivoRecibido> {
  return obtenerArchivo(`/api/solicitudes/${idSolicitud}/constancia`, 'constancia-moica.pdf');
}

/** Si Moica emitió una constancia con ese código, o `null` si no la reconoce. No pide sesión. */
export function comprobarCodigo(codigo: string): Promise<CodigoReconocido | null> {
  return leerOInexistente(`/api/constancias/${soloLoEscribible(codigo)}`);
}

/** El acuerdo de ese código, o `null` si quien pregunta no es una de sus dos partes. */
export function obtenerAcuerdoDeUnCodigo(codigo: string): Promise<AcuerdoDeUnCodigo | null> {
  return leerOInexistente(`/api/constancias/${soloLoEscribible(codigo)}/acuerdo`);
}

/** Los guiones son de lectura: un código se reconoce por sus letras y números. */
function soloLoEscribible(codigo: string): string {
  return codigo.replace(/[^a-z0-9]/gi, '') || '-';
}

async function leerOInexistente<T>(ruta: string): Promise<T | null> {
  try {
    return await obtenerJson<T>(ruta);
  } catch (error) {
    if (error instanceof ErrorDeApi && error.estado === 404) {
      return null;
    }
    throw error;
  }
}
