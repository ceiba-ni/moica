import type { PrecioPublicado, UnidadPrecio } from '../../comun/precio';

export type EstadoSolicitud = 'PENDIENTE' | 'ACEPTADA' | 'RECHAZADA' | 'CANCELADA' | 'COMPLETADA';

export interface CambioEstadoSolicitud {
  idCambioEstadoSolicitud: number;
  estadoAnterior: EstadoSolicitud | null;
  estadoNuevo: EstadoSolicitud;
  porRevocacionBasica: boolean;
  idActor: number | null;
  nombreActor: string | null;
  motivo: string | null;
  fechaCambio: string;
}

export type EstadoOferta = 'VIGENTE' | 'RECHAZADA' | 'ACEPTADA';

/**
 * Precio, alcance y horario. `total` es nulo si es una tarifa sin cantidad, y un texto decimal si
 * existe: importe por cantidad puede tener más cifras de las que un `number` conserva.
 */
export interface CondicionesDeServicio {
  importe: number;
  moneda: 'NIO';
  unidadPrecio: UnidadPrecio;
  unidadPersonalizada: string | null;
  cantidad: number | null;
  total: string | null;
  alcance: string;
  fechaServicio: string;
}

/** La última revisión propuesta. Las anteriores no se conservan. */
export interface Oferta extends CondicionesDeServicio {
  revision: number;
  idAutor: number;
  estado: EstadoOferta;
  fechaPropuesta: string;
  fechaRespuesta: string | null;
}

/** Lo que se aceptó. No cambia aunque cambien el anuncio, el perfil o un acuerdo posterior. */
export interface Acuerdo extends CondicionesDeServicio {
  idAcuerdoServicio: number;
  numero: number;
  idCliente: number;
  /** Los nombres de ese momento; nulos en lo contratado antes de que se guardaran. */
  nombreCliente: string | null;
  idPrestador: number;
  nombrePrestador: string | null;
  idAutor: number;
  idAceptante: number;
  revisionAceptada: number;
  nombreServicio: string;
  /** Por qué reemplazó al anterior; nulo en el primero. */
  motivo: string | null;
  fechaPropuesta: string;
  fechaAceptacion: string;
}

export type EstadoAjuste = 'VIGENTE' | 'ACEPTADO' | 'RECHAZADO' | 'RETIRADO' | 'DESCARTADO';

/**
 * El último cambio propuesto sobre un acuerdo, con las condiciones completas que quedarían.
 *
 * En pantalla se llama «cambio». Los anteriores no se conservan: solo cuenta lo aceptado.
 */
export interface Ajuste extends CondicionesDeServicio {
  revision: number;
  idAutor: number;
  estado: EstadoAjuste;
  motivo: string;
  fechaPropuesta: string;
  fechaRespuesta: string | null;
}

export interface PeticionContacto {
  idPeticionContacto: number;
  idSolicitante: number;
  estado: 'PENDIENTE' | 'AUTORIZADA' | 'RECHAZADA';
  fechaPeticion: string;
  fechaRespuesta: string | null;
}

export interface PrecioAProponer {
  importe: number;
  unidadPrecio: UnidadPrecio;
  unidadPersonalizada: string | null;
  cantidad: number | null;
}

/** `revisionVista` es la oferta que la persona tenía delante, 0 si no había ninguna. */
export interface OfertaAProponer extends PrecioAProponer {
  revisionVista: number;
  alcance: string;
  fechaServicio: string;
}

/** Solo viaja lo que cambia: lo nulo queda como está acordado. */
export interface CambioAProponer {
  precio: PrecioAProponer | null;
  fechaServicio: string | null;
  alcance: string | null;
  motivo: string;
}

/** Lo que la persona tenía delante al proponer. `revisionVista` es 0 si no había ningún cambio. */
export interface AjusteAProponer extends CambioAProponer {
  acuerdoVisto: number;
  revisionVista: number;
}

/**
 * Sobre qué acuerdo se cierra. `cambioADescartar` es la revisión pendiente que la persona aceptó
 * perder: sin ella, el servidor no completa mientras haya un cambio por responder.
 */
export interface CierreDeSolicitud {
  acuerdoVisto: number | null;
  cambioADescartar: number | null;
}

export interface ResumenDeSolicitudServicio {
  idSolicitudServicio: number;
  idServicioPublicado: number;
  nombreServicio: string;
  idCliente: number;
  nombreCliente: string;
  idPrestador: number;
  nombrePublicoPrestador: string;
  idMunicipio: number;
  nombreMunicipio: string;
  estadoActual: EstadoSolicitud;
  fechaPreferida: string | null;
  fechaCreacion: string;
  /** Si hay hilo que leer: lo decide el backend. */
  tieneChat: boolean;
  oferta: Oferta | null;
  /** El que rige. Nulo sin contratar y en lo contratado antes de que existieran los acuerdos. */
  acuerdo: Acuerdo | null;
  /** Nulo si después de contratar nadie propuso un cambio. */
  ajuste: Ajuste | null;
}

export interface DatosDeSolicitudServicio extends ResumenDeSolicitudServicio {
  nombreDepartamento: string;
  descripcionNecesidad: string;
  indicacionUbicacion: string;
  fechaActualizacion: string;
  /** El precio al enviar el caso; nulo si la solicitud es anterior a que se guardara. */
  precioVisto: PrecioPublicado | null;
  precioVigente: PrecioPublicado;
  precioCambio: boolean;
  /** Los que rigieron antes, del primero al último. */
  acuerdosAnteriores: Acuerdo[];
  peticionContacto: PeticionContacto | null;
  puedePedirContacto: boolean;
  admiteMensajes: boolean;
  historial: CambioEstadoSolicitud[];
}

export interface MunicipioDeCatalogo {
  idMunicipio: number;
  nombre: string;
}

export interface DepartamentoDeCatalogo {
  idDepartamento: number;
  nombre: string;
  municipios: MunicipioDeCatalogo[];
}

export interface DatosDeContratacion {
  idServicioPublicado: number;
  descripcionNecesidad: string;
  idMunicipio: number;
  indicacionUbicacion: string;
  fechaPreferida: string | null;
  /** El precio que la persona tenía delante: si ya no es el publicado, no se crea nada. */
  precioVisto: PrecioPublicado;
}

export interface MensajeSolicitud {
  idMensajeSolicitud: number;
  idSolicitudServicio: number;
  idRemitente: number;
  nombreRemitente: string;
  contenido: string;
  fechaEnvio: string;
}

export interface ContactoRevelado {
  idMedioContactoPrestador: number;
  contenido: string;
  ordenVisualizacion: number;
}

/** Rol en que quedó calificada la contraparte. Lo deriva el backend, nunca el navegador. */
export type RolCalificado = 'CLIENTE' | 'PRESTADOR';

/** Una calificación ya emitida. En el MVP no se edita ni se borra. */
export interface DatosDeCalificacion {
  idCalificacionUsuario: number;
  idSolicitudServicio: number;
  idCalificador: number;
  idCalificado: number;
  rolCalificado: RolCalificado;
  puntuacion: number;
  comentario: string | null;
  fechaCreacion: string;
  visibilidad: VisibilidadComentario;
  /** Se devuelve al cambiar la privacidad, para no publicar desde una pantalla vieja. */
  revisionVisibilidad: number;
  retiradoPorModeracion: boolean;
}

/** Quién puede leer el comentario, según lo eligió su autor. */
export type VisibilidadComentario = 'PRIVADO' | 'PUBLICO_ANONIMO' | 'PUBLICO_CON_NOMBRE';

/**
 * Qué puede hacer la sesión con la calificación de una solicitud.
 *
 * `puedeCalificar` lo decide el servidor —solicitud completada, sin calificación
 * previa y cuenta activa—. Ocultar el formulario no autoriza nada: el envío se
 * vuelve a comprobar en el backend.
 */
export interface EstadoDeCalificacion {
  idSolicitudServicio: number;
  solicitudCompletada: boolean;
  idCalificado: number;
  nombreCalificado: string;
  rolCalificado: RolCalificado;
  puedeCalificar: boolean;
  calificacionEmitida: DatosDeCalificacion | null;
}

/** Lo único que el navegador envía al calificar: el resto lo pone el servidor. */
export interface CalificacionAEmitir {
  puntuacion: number;
  comentario: string | null;
  /** Solo viaja si hay un comentario sobre un prestador; sin ella, el backend lo guarda privado. */
  visibilidad?: VisibilidadComentario;
}

/** Etapa vigente de la revisión de un caso de moderación. */
export type EstadoCasoModeracion = 'ABIERTO' | 'EN_REVISION' | 'CERRADO' | 'REABIERTO';

/**
 * El caso que esta persona abrió, tal como se lo devuelve el backend.
 *
 * No trae nada administrativo: ni responsable, ni medida, ni resultado, ni resolución. Eso
 * pertenece al área administrativa, no al acuse del reporte.
 */
export interface DatosDeCasoModeracion {
  idCasoModeracion: number;
  idSolicitudServicio: number;
  idReportado: number;
  nombreReportado: string;
  motivo: string;
  descripcion: string;
  estadoActual: EstadoCasoModeracion;
  fechaApertura: string;
}

/**
 * Qué puede hacer la sesión con el reporte de una solicitud.
 *
 * `puedeReportar` lo decide el servidor —basta con participar y no haber reportado ya—. Ocultar el formulario no autoriza nada: el envío se
 * vuelve a comprobar en el backend.
 */
export interface EstadoDeReporte {
  idSolicitudServicio: number;
  idReportado: number;
  nombreReportado: string;
  puedeReportar: boolean;
  casoAbierto: DatosDeCasoModeracion | null;
}

/** Lo único que el navegador envía al reportar: el reportado lo pone el servidor. */
export interface ReporteAPresentar {
  motivo: string;
  descripcion: string;
}
