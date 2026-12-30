/**
 * Punto de entrada de la capacidad de solicitudes de servicio.
 *
 * Para enlazar sin cargar pantallas, el punto de entrada público es `./rutas`.
 */

export { default as AccionDeSolicitud } from './componentes/AccionDeSolicitud';
export { default as CondicionesDeOferta } from './componentes/CondicionesDeOferta';
export { default as DetalleDeSolicitud } from './paginas/DetalleDeSolicitud';
export { default as Mensajes } from './paginas/Mensajes';
export { default as FormularioDeReporte } from './componentes/FormularioDeReporte';
export { default as MisSolicitudes } from './paginas/MisSolicitudes';
export { default as NuevaSolicitud } from './paginas/NuevaSolicitud';
export type {
  CambioEstadoSolicitud,
  DatosDeSolicitudServicio,
  EstadoSolicitud,
  MensajeSolicitud,
  ReporteAPresentar,
  VisibilidadComentario,
} from './tipos';
export {
  RUTA_DETALLE_SOLICITUD,
  RUTA_MENSAJES,
  RUTA_NUEVA_SOLICITUD,
  RUTA_SOLICITUDES,
  rutaDeMensajes,
  rutaDeNuevaSolicitud,
  rutaDeSolicitud,
} from './rutas';
