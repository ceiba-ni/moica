package com.moica.calificacion.dto;

import com.moica.calificacion.entity.CalificacionUsuario;
import com.moica.calificacion.entity.VisibilidadComentario;

/**
 * Un comentario tal como lo necesita quien modera, con su autoría aunque se publicara sin nombre.
 *
 * <p>Nunca sale del área administrativa: lo que lee cualquiera es {@link ComentarioPublico}.
 *
 * @param idCasoRetiro el caso que lo retiró, nulo si sigue como lo dejó su autor
 */
public record ComentarioEnModeracion(
    Long idCalificacionUsuario,
    Long idSolicitudServicio,
    Long idAutor,
    Long idPrestador,
    String nombrePrestador,
    short puntuacion,
    String comentario,
    VisibilidadComentario visibilidad,
    Long idCasoRetiro) {

  public static ComentarioEnModeracion de(
      CalificacionUsuario calificacion, String nombrePrestador) {
    return new ComentarioEnModeracion(
        calificacion.getIdCalificacionUsuario(),
        calificacion.getIdSolicitudServicio(),
        calificacion.getIdCalificador(),
        calificacion.getIdCalificado(),
        nombrePrestador,
        calificacion.getPuntuacion(),
        calificacion.getComentario(),
        calificacion.getVisibilidad(),
        calificacion.getIdCasoRetiro());
  }

  /** Si esa cuenta escribió el comentario o es el prestador del que habla. */
  public boolean involucraA(Long idUsuario) {
    return idAutor.equals(idUsuario) || idPrestador.equals(idUsuario);
  }
}
