package com.moica.solicitud.dto;

import com.moica.solicitud.entity.EstadoSolicitud;

/**
 * Quiénes participan en una solicitud y qué permite hoy a cada uno.
 *
 * <p>Existe para que esas reglas se resuelvan **una sola vez**, en la capacidad que es dueña del
 * estado. Cada permiso tiene su método: conversar, ver los medios externos y contratar son
 * decisiones independientes, y autorizar una no concede las demás. Reportar no aparece porque basta
 * con participar.
 *
 * <p>{@code llegoAAceptada} no se deduce del estado vigente: una solicitud {@code CANCELADA} puede
 * venir de {@code PENDIENTE} —y entonces nunca se contrató— o de {@code ACEPTADA}. La diferencia
 * solo la conoce {@code CambioEstadoSolicitud}.
 *
 * @param idPrestador el prestador destinatario, resuelto desde el servicio publicado
 * @param llegoAAceptada si alguna vez se contrató
 * @param contactoAutorizado si la contraparte autorizó conversar antes de contratar
 */
public record ParticipacionEnSolicitud(
    Long idSolicitudServicio,
    Long idCliente,
    Long idPrestador,
    EstadoSolicitud estadoActual,
    boolean llegoAAceptada,
    boolean contactoAutorizado) {

  public boolean esCliente(Long idUsuario) {
    return idCliente.equals(idUsuario);
  }

  public boolean esPrestador(Long idUsuario) {
    return idPrestador.equals(idUsuario);
  }

  /** Si hay hilo que leer. Una vez abierto, cerrar la solicitud no lo esconde. */
  public boolean tieneChat() {
    return llegoAAceptada || contactoAutorizado;
  }

  /** Si el hilo admite mensajes nuevos: solo mientras la solicitud sigue abierta. */
  public boolean admiteMensajesNuevos() {
    return estadoActual == EstadoSolicitud.ACEPTADA
        || (estadoActual == EstadoSolicitud.PENDIENTE && contactoAutorizado);
  }

  /** Los medios externos se revelan por contratar, nunca por haber autorizado el chat. */
  public boolean revelaContactos() {
    return llegoAAceptada;
  }
}
