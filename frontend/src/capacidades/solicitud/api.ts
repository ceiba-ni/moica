import { cuentaEsperada, enviarJson, obtenerJson } from '../../comun/api';
import type {
  AjusteAProponer,
  CierreDeSolicitud,
  CalificacionAEmitir,
  ContactoRevelado,
  DatosDeCasoModeracion,
  DatosDeContratacion,
  DatosDeSolicitudServicio,
  DepartamentoDeCatalogo,
  EstadoDeCalificacion,
  EstadoDeReporte,
  DatosDeCalificacion,
  MensajeSolicitud,
  OfertaAProponer,
  ReporteAPresentar,
  ResumenDeSolicitudServicio,
  VisibilidadComentario,
} from './tipos';

const RUTA = '/api/solicitudes';
const RUTA_CATALOGO = '/api/catalogos/departamentos';

export function obtenerCatalogoTerritorial(): Promise<DepartamentoDeCatalogo[]> {
  return obtenerJson(RUTA_CATALOGO);
}

export function listarEnviadas(): Promise<ResumenDeSolicitudServicio[]> {
  return obtenerJson(`${RUTA}/enviadas`);
}

export function listarRecibidas(): Promise<ResumenDeSolicitudServicio[]> {
  return obtenerJson(`${RUTA}/recibidas`);
}

export function obtenerSolicitud(idSolicitud: number): Promise<DatosDeSolicitudServicio> {
  return obtenerJson(`${RUTA}/${idSolicitud}`);
}

export function crearSolicitud(datos: DatosDeContratacion): Promise<DatosDeSolicitudServicio> {
  return enviarJson('POST', RUTA, datos);
}

/** Propone o contraoferta. Sustituye a la oferta anterior. */
export function enviarOferta(
  idSolicitud: number,
  oferta: OfertaAProponer
): Promise<DatosDeSolicitudServicio> {
  return enviarJson('POST', `${RUTA}/${idSolicitud}/oferta`, oferta);
}

/** Rechaza esa revisión de la oferta. El caso sigue abierto. */
export function rechazarOferta(
  idSolicitud: number,
  revision: number
): Promise<DatosDeSolicitudServicio> {
  return enviarJson('POST', `${RUTA}/${idSolicitud}/oferta/rechazo`, { revision });
}

/** Contrata esa revisión de la oferta. Es la única acción que contrata. */
export function aceptarOferta(
  idSolicitud: number,
  revision: number
): Promise<DatosDeSolicitudServicio> {
  return enviarJson('POST', `${RUTA}/${idSolicitud}/aceptacion`, { revision });
}

/** Propone un cambio del acuerdo, o contraoferta el que está pendiente. */
export function proponerAjuste(
  idSolicitud: number,
  ajuste: AjusteAProponer
): Promise<DatosDeSolicitudServicio> {
  return enviarJson('POST', `${RUTA}/${idSolicitud}/ajuste`, ajuste);
}

/** Acepta, rechaza o retira esa revisión del cambio propuesto. Aceptar agrega un acuerdo. */
export function responderAjuste(
  idSolicitud: number,
  revision: number,
  respuesta: 'aceptacion' | 'rechazo' | 'retiro'
): Promise<DatosDeSolicitudServicio> {
  return enviarJson('POST', `${RUTA}/${idSolicitud}/ajuste/${respuesta}`, { revision });
}

export function pedirContacto(idSolicitud: number): Promise<DatosDeSolicitudServicio> {
  return enviarJson('POST', `${RUTA}/${idSolicitud}/contacto`, {});
}

export function responderContacto(
  idSolicitud: number,
  idPeticion: number,
  respuesta: 'autorizacion' | 'rechazo'
): Promise<DatosDeSolicitudServicio> {
  return enviarJson('POST', `${RUTA}/${idSolicitud}/contacto/${idPeticion}/${respuesta}`, {});
}

export function rechazarSolicitud(idSolicitud: number): Promise<DatosDeSolicitudServicio> {
  return enviarJson('POST', `${RUTA}/${idSolicitud}/rechazo`, {});
}

export function cancelarSolicitud(
  idSolicitud: number,
  motivo?: string
): Promise<DatosDeSolicitudServicio> {
  return enviarJson(
    'POST',
    `${RUTA}/${idSolicitud}/cancelacion`,
    motivo === undefined ? {} : { motivo }
  );
}

export function completarSolicitud(
  idSolicitud: number,
  cierre: CierreDeSolicitud
): Promise<DatosDeSolicitudServicio> {
  return enviarJson('POST', `${RUTA}/${idSolicitud}/completado`, cierre);
}

/** El hilo completo de una solicitud, en orden cronológico. */
export function listarMensajes(idSolicitud: number): Promise<MensajeSolicitud[]> {
  return obtenerJson(`${RUTA}/${idSolicitud}/mensajes`);
}

/** Agrega un mensaje. El remitente lo pone el backend a partir de la sesión. */
export function enviarMensaje(idSolicitud: number, contenido: string): Promise<MensajeSolicitud> {
  return enviarJson('POST', `${RUTA}/${idSolicitud}/mensajes`, { contenido });
}

/**
 * Los contactos externos del prestador, revelados al cliente que contrató.
 *
 * Es una superficie propia: no viajan en el detalle ni en las bandejas. Quien elige publicarlos
 * los muestra además en su perfil público.
 */
export function obtenerContactosRevelados(idSolicitud: number): Promise<ContactoRevelado[]> {
  return obtenerJson(`${RUTA}/${idSolicitud}/contactos`);
}

/** A quién califica la sesión, en qué rol y si todavía puede hacerlo. */
export function obtenerEstadoDeCalificacion(idSolicitud: number): Promise<EstadoDeCalificacion> {
  return obtenerJson(`${RUTA}/${idSolicitud}/calificacion`);
}

/** Emite la calificación. El calificado y su rol los pone el backend, no este cuerpo. */
export function enviarCalificacion(
  idUsuario: number | undefined,
  idSolicitud: number,
  calificacion: CalificacionAEmitir
): Promise<DatosDeCalificacion> {
  return enviarJson(
    'POST',
    `${RUTA}/${idSolicitud}/calificacion`,
    calificacion,
    cuentaEsperada(idUsuario)
  );
}

/** Cambia quién puede leer el comentario propio. `revision` es la que la pantalla estaba viendo. */
export function cambiarPrivacidad(
  idUsuario: number | undefined,
  idSolicitud: number,
  cambio: { visibilidad: VisibilidadComentario; revision: number }
): Promise<DatosDeCalificacion> {
  return enviarJson(
    'PUT',
    `${RUTA}/${idSolicitud}/calificacion/visibilidad`,
    cambio,
    cuentaEsperada(idUsuario)
  );
}

/** A quién puede reportar la sesión, si la solicitud lo admite y qué caso abrió, si abrió uno. */
export function obtenerEstadoDeReporte(idSolicitud: number): Promise<EstadoDeReporte> {
  return obtenerJson(`${RUTA}/${idSolicitud}/caso-moderacion`);
}

/** Abre el caso de moderación. El reportado lo pone el backend, no este cuerpo. */
export function enviarReporte(
  idSolicitud: number,
  reporte: ReporteAPresentar
): Promise<DatosDeCasoModeracion> {
  return enviarJson('POST', `${RUTA}/${idSolicitud}/caso-moderacion`, reporte);
}
