package com.moica.guardado.repository;

import java.util.List;
import org.springframework.jdbc.core.JdbcOperations;
import org.springframework.stereotype.Repository;

/**
 * Las dos listas de guardados, tablas de {@code V60}.
 *
 * <p>SQL directo y no entidades: son pares de identificadores, y {@code ON CONFLICT DO NOTHING}
 * resuelve en la base que repetir un guardado, incluso a la vez, no falle ni duplique.
 */
@Repository
public class GuardadoRepository {

  private final JdbcOperations jdbc;

  public GuardadoRepository(JdbcOperations jdbc) {
    this.jdbc = jdbc;
  }

  public List<Long> serviciosDe(Long idUsuario) {
    return jdbc.queryForList(
        """
        SELECT id_servicio_publicado FROM servicio_guardado WHERE id_usuario = ?
        ORDER BY fecha_creacion DESC, id_servicio_publicado DESC
        """,
        Long.class,
        idUsuario);
  }

  public List<Long> prestadoresDe(Long idUsuario) {
    return jdbc.queryForList(
        """
        SELECT id_prestador FROM prestador_guardado WHERE id_usuario = ?
        ORDER BY fecha_creacion DESC, id_prestador DESC
        """,
        Long.class,
        idUsuario);
  }

  public void guardarServicio(Long idUsuario, Long idServicio) {
    jdbc.update(
        """
        INSERT INTO servicio_guardado (id_usuario, id_servicio_publicado) VALUES (?, ?)
        ON CONFLICT DO NOTHING
        """,
        idUsuario,
        idServicio);
  }

  public void guardarPrestador(Long idUsuario, Long idPrestador) {
    jdbc.update(
        """
        INSERT INTO prestador_guardado (id_usuario, id_prestador) VALUES (?, ?)
        ON CONFLICT DO NOTHING
        """,
        idUsuario,
        idPrestador);
  }

  public void quitarServicio(Long idUsuario, Long idServicio) {
    jdbc.update(
        "DELETE FROM servicio_guardado WHERE id_usuario = ? AND id_servicio_publicado = ?",
        idUsuario,
        idServicio);
  }

  public void quitarPrestador(Long idUsuario, Long idPrestador) {
    jdbc.update(
        "DELETE FROM prestador_guardado WHERE id_usuario = ? AND id_prestador = ?",
        idUsuario,
        idPrestador);
  }
}
