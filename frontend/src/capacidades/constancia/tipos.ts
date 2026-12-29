import type { Acuerdo, EstadoSolicitud } from '../solicitud/tipos';

/** Lo que se le dice a cualquiera que presente el código de una constancia. */
export interface CodigoReconocido {
  codigo: string;
  fechaEmision: string;
  fechaAcuerdo: string;
  /** Si después se aceptó otro acuerdo. No se sabe cuál ni qué cambió. */
  hayUnoPosterior: boolean;
}

/** Lo que dice una constancia. Solo lo reciben sus dos partes. */
export interface AcuerdoDeUnCodigo {
  idSolicitudServicio: number;
  /** El que quedó impreso: la solicitud pudo cerrarse después. */
  estadoAlEmitir: EstadoSolicitud;
  acuerdo: Acuerdo;
}
