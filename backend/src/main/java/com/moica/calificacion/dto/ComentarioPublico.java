package com.moica.calificacion.dto;

import com.moica.calificacion.entity.CalificacionUsuario;
import com.moica.calificacion.entity.VisibilidadComentario;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.UUID;
import java.util.function.Supplier;

/**
 * Un comentario tal como lo lee cualquiera en el perfil de un prestador.
 *
 * <p>Es una lista cerrada de lo que puede salir. No lleva identificadores de la calificación, de la
 * solicitud, del servicio ni de las personas, y la fecha se queda en el mes: con el instante exacto
 * el prestador reconocería al autor de un anónimo.
 *
 * @param referencia identificador aleatorio, sirve para reportarlo
 * @param nombreAutor nulo cuando el autor eligió publicarlo sin nombre
 */
public record ComentarioPublico(
    UUID referencia, short puntuacion, String comentario, YearMonth mes, String nombreAutor) {

  /** La consulta que ordena los comentarios agrupa el mes con esta misma zona. */
  private static final ZoneId ZONA = ZoneId.of("America/Managua");

  /**
   * @param nombreAutor se pide solo si el comentario lleva nombre; de un anónimo no se lee
   */
  public static ComentarioPublico de(
      CalificacionUsuario calificacion, Supplier<String> nombreAutor) {
    return new ComentarioPublico(
        calificacion.getReferenciaPublica(),
        calificacion.getPuntuacion(),
        calificacion.getComentario(),
        YearMonth.from(calificacion.getFechaCreacion().atZoneSameInstant(ZONA)),
        calificacion.getVisibilidad() == VisibilidadComentario.PUBLICO_CON_NOMBRE
            ? nombreAutor.get()
            : null);
  }
}
