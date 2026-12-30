package com.moica.calificacion.repository;

import com.moica.calificacion.dto.AgregadoDeCalificaciones;
import com.moica.calificacion.entity.CalificacionUsuario;
import com.moica.calificacion.entity.RolCalificado;
import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Slice;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CalificacionUsuarioRepository extends JpaRepository<CalificacionUsuario, Long> {

  /** La calificación que una persona emitió en una solicitud, si la emitió. */
  Optional<CalificacionUsuario> findByIdSolicitudServicioAndIdCalificador(
      Long idSolicitudServicio, Long idCalificador);

  boolean existsByIdSolicitudServicioAndIdCalificador(Long idSolicitudServicio, Long idCalificador);

  /**
   * Promedio, cantidad y desglose de varias personas en un mismo rol, en una sola consulta.
   *
   * <p>Acepta una colección y no un identificador a propósito: una pantalla de exploración pinta
   * muchas tarjetas del mismo o de distintos prestadores, y resolver la reputación tarjeta por
   * tarjeta añadiría una consulta por tarjeta. Para una sola persona se le pasa una colección de
   * uno, de modo que no haya dos formas de calcular lo mismo.
   *
   * <p>Solo aparecen en el resultado las personas con al menos una calificación: la agrupación no
   * inventa filas. Quien falte no tiene reputación todavía, y eso lo resuelve el servicio.
   *
   * <p>El índice {@code ix_calificacion_usuario_calificado_rol} está declarado con estas mismas
   * columnas más la puntuación, así que el recorrido no vuelve a la tabla.
   */
  @Query(
      """
      SELECT new com.moica.calificacion.dto.AgregadoDeCalificaciones(
        calificacion.idCalificado,
        AVG(calificacion.puntuacion),
        COUNT(calificacion),
        SUM(CASE WHEN calificacion.puntuacion = 1 THEN 1L ELSE 0L END),
        SUM(CASE WHEN calificacion.puntuacion = 2 THEN 1L ELSE 0L END),
        SUM(CASE WHEN calificacion.puntuacion = 3 THEN 1L ELSE 0L END),
        SUM(CASE WHEN calificacion.puntuacion = 4 THEN 1L ELSE 0L END),
        SUM(CASE WHEN calificacion.puntuacion = 5 THEN 1L ELSE 0L END))
      FROM CalificacionUsuario calificacion
      WHERE calificacion.rolCalificado = :rolCalificado
        AND calificacion.idCalificado IN :idsCalificado
      GROUP BY calificacion.idCalificado
      """)
  List<AgregadoDeCalificaciones> agregarPorCalificado(
      @Param("rolCalificado") RolCalificado rolCalificado,
      @Param("idsCalificado") Collection<Long> idsCalificado);

  /**
   * Los comentarios que cualquiera puede leer sobre un prestador, del mes más reciente al más
   * antiguo.
   *
   * <p>Es la única consulta que alimenta la superficie pública, así que el filtro vive aquí y no en
   * quien llama. Dentro del mes ordena la referencia aleatoria: ordenar por fecha diría cuál de dos
   * anónimos se escribió antes, que es lo que el mes evita contar.
   */
  @Query(
      value =
          """
          SELECT c.* FROM calificacion_usuario c
          WHERE c.id_calificado = :idPrestador
            AND c.rol_calificado = 'PRESTADOR'
            AND c.visibilidad <> 'PRIVADO'
            AND c.id_caso_retiro IS NULL
          ORDER BY date_trunc('month', c.fecha_creacion AT TIME ZONE 'America/Managua') DESC,
            c.referencia_publica
          """,
      nativeQuery = true)
  Slice<CalificacionUsuario> publicadosSobre(
      @Param("idPrestador") Long idPrestador, Pageable pagina);

  /** Si esa cuenta escribió o recibió la calificación, sin cargarla. */
  @Query(
      """
      SELECT COUNT(c) > 0 FROM CalificacionUsuario c
      WHERE c.idCalificacionUsuario = :id
        AND (c.idCalificador = :idUsuario OR c.idCalificado = :idUsuario)
      """)
  boolean involucraA(@Param("id") Long idCalificacionUsuario, @Param("idUsuario") Long idUsuario);

  /*
   * Las tres lecturas con bloqueo. Cambiar la visibilidad, reportar y retirar
   * escriben o dependen de la misma fila, y quien espera debe decidir con lo que
   * dejó quien llegó antes. Nadie debe cargar la entidad antes de pedir su
   * bloqueo: Hibernate devolvería la copia vieja sin releerla.
   */

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query(
      """
      SELECT c FROM CalificacionUsuario c
      WHERE c.idSolicitudServicio = :idSolicitud AND c.idCalificador = :idCalificador
      """)
  Optional<CalificacionUsuario> bloquearLaEmitida(
      @Param("idSolicitud") Long idSolicitudServicio, @Param("idCalificador") Long idCalificador);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("SELECT c FROM CalificacionUsuario c WHERE c.referenciaPublica = :referencia")
  Optional<CalificacionUsuario> bloquearPorReferencia(@Param("referencia") UUID referencia);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("SELECT c FROM CalificacionUsuario c WHERE c.idCalificacionUsuario = :id")
  Optional<CalificacionUsuario> bloquearPorId(@Param("id") Long idCalificacionUsuario);
}
