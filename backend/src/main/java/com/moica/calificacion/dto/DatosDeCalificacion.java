package com.moica.calificacion.dto;

import com.moica.calificacion.entity.CalificacionUsuario;
import com.moica.calificacion.entity.RolCalificado;
import com.moica.calificacion.entity.VisibilidadComentario;
import java.time.OffsetDateTime;

/**
 * Una calificación ya emitida, tal como se la devolvemos a quien la escribió.
 *
 * <p>Se entrega para que la interfaz pueda mostrar un estado final honesto —esto fue lo que
 * pusiste, y no se puede cambiar— y quién lee hoy el comentario, en lugar de un formulario vacío
 * tras recargar la página.
 *
 * <p>No lleva nombres ni correos: es la calificación de la sesión sobre una solicitud que la sesión
 * ya tiene abierta. Es solo para su autor: lo que se publica es {@link ComentarioPublico}.
 *
 * @param revisionVisibilidad se devuelve al cambiar la visibilidad, para no publicar con una
 *     pantalla vieja
 * @param retiradoPorModeracion si Moica dejó de mostrarlo. No dice quién lo reportó ni quién
 *     decidió
 */
public record DatosDeCalificacion(
    Long idCalificacionUsuario,
    Long idSolicitudServicio,
    Long idCalificador,
    Long idCalificado,
    RolCalificado rolCalificado,
    short puntuacion,
    String comentario,
    OffsetDateTime fechaCreacion,
    VisibilidadComentario visibilidad,
    int revisionVisibilidad,
    boolean retiradoPorModeracion) {

  public static DatosDeCalificacion de(CalificacionUsuario calificacion) {
    return new DatosDeCalificacion(
        calificacion.getIdCalificacionUsuario(),
        calificacion.getIdSolicitudServicio(),
        calificacion.getIdCalificador(),
        calificacion.getIdCalificado(),
        calificacion.getRolCalificado(),
        calificacion.getPuntuacion(),
        calificacion.getComentario(),
        calificacion.getFechaCreacion(),
        calificacion.getVisibilidad(),
        calificacion.getRevisionVisibilidad(),
        calificacion.getIdCasoRetiro() != null);
  }
}
