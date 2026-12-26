package com.moica.prestador.repository;

import com.moica.prestador.entity.MedioContactoPrestador;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface MedioContactoPrestadorRepository
    extends JpaRepository<MedioContactoPrestador, Long> {

  /** El desempate por identificador da un orden estable cuando dos filas comparten posición. */
  List<MedioContactoPrestador>
      findByIdPrestadorOrderByOrdenVisualizacionAscIdMedioContactoPrestadorAsc(Long idPrestador);

  /** Buscar por clave y propietario a la vez es lo que impide operar sobre contactos ajenos. */
  Optional<MedioContactoPrestador> findByIdMedioContactoPrestadorAndIdPrestador(
      Long idMedioContactoPrestador, Long idPrestador);

  /**
   * Los contactos que el prestador publica, con el permiso decidido en la misma sentencia.
   *
   * <p>En {@code READ COMMITTED} cada sentencia ve su propia instantánea: leer primero la
   * preferencia y después los contactos permitiría publicar uno creado cuando ya eran privados.
   *
   * @return sin filas si no los publica o su perfil dejó de ser visible; una sola fila nula si los
   *     publica pero no tiene ninguno
   */
  @Query(
      """
      SELECT contacto FROM PerfilPrestador perfil
      JOIN Usuario usuario ON usuario.idUsuario = perfil.idPrestador
      LEFT JOIN MedioContactoPrestador contacto ON contacto.idPrestador = perfil.idPrestador
      WHERE perfil.idPrestador = :idPrestador
        AND perfil.visibilidadContactos
          = com.moica.prestador.entity.VisibilidadContactos.SIEMPRE
        AND perfil.nivelVerificacion
          <> com.moica.prestador.entity.NivelVerificacionPrestador.SIN_VERIFICAR
        AND usuario.estadoCuenta = com.moica.usuario.entity.EstadoCuenta.ACTIVA
      ORDER BY contacto.ordenVisualizacion ASC, contacto.idMedioContactoPrestador ASC
      """)
  List<MedioContactoPrestador> buscarPublicados(@Param("idPrestador") Long idPrestador);
}
