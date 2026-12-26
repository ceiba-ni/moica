package com.moica.solicitud.repository;

import com.moica.solicitud.entity.EstadoSolicitud;
import com.moica.solicitud.entity.SolicitudServicio;
import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SolicitudServicioRepository extends JpaRepository<SolicitudServicio, Long> {

  List<SolicitudServicio> findByIdClienteOrderByFechaCreacionDescIdSolicitudServicioDesc(
      Long idCliente);

  List<SolicitudServicio>
      findByIdServicioPublicadoInOrderByFechaCreacionDescIdSolicitudServicioDesc(
          Collection<Long> idsServicioPublicado);

  long countByIdServicioPublicadoInAndEstadoActual(
      Collection<Long> idsServicioPublicado, EstadoSolicitud estadoActual);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query(
      """
      SELECT s FROM SolicitudServicio s
      WHERE s.idServicioPublicado IN :servicios
        AND s.estadoActual = com.moica.solicitud.entity.EstadoSolicitud.PENDIENTE
      ORDER BY s.idSolicitudServicio
      """)
  List<SolicitudServicio> bloquearPendientes(@Param("servicios") Collection<Long> servicios);

  /** Lo que nunca cambia de una solicitud. Ver {@link #buscarPartes}. */
  record PartesDeSolicitud(Long idCliente, Long idServicioPublicado) {}

  /** Lee las partes sin traer la entidad, que así se carga por primera vez ya bloqueada. */
  @Query(
      """
      SELECT new com.moica.solicitud.repository.SolicitudServicioRepository$PartesDeSolicitud(
          s.idCliente, s.idServicioPublicado)
      FROM SolicitudServicio s WHERE s.idSolicitudServicio = :id
      """)
  Optional<PartesDeSolicitud> buscarPartes(@Param("id") Long id);

  /**
   * La solicitud con su fila bloqueada hasta el final de la transacción.
   *
   * <p>Las transiciones manuales pasan por aquí. Dos acciones simultáneas sobre la misma fila se
   * ponen en cola: la segunda lee el estado que dejó la primera y no puede aplicar un cambio
   * incompatible.
   */
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query(
      "SELECT solicitud FROM SolicitudServicio solicitud"
          + " WHERE solicitud.idSolicitudServicio = :idSolicitudServicio")
  Optional<SolicitudServicio> bloquearPorId(@Param("idSolicitudServicio") Long idSolicitudServicio);
}
