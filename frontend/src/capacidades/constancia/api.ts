import { obtenerArchivo, type ArchivoRecibido } from '../../comun/api';

/** El PDF con lo acordado en una solicitud. El servidor solo lo entrega a sus dos participantes. */
export function obtenerConstancia(idSolicitud: number): Promise<ArchivoRecibido> {
  return obtenerArchivo(`/api/solicitudes/${idSolicitud}/constancia`, 'constancia-moica.pdf');
}
