package com.moica.solicitud.repository;

import com.moica.solicitud.entity.AcuerdoServicio;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AcuerdoServicioRepository extends JpaRepository<AcuerdoServicio, Long> {

  Optional<AcuerdoServicio> findByIdSolicitudServicioAndNumero(
      Long idSolicitudServicio, int numero);

  /** Todo lo que se acordó en una solicitud, desde el acuerdo que contrató. */
  List<AcuerdoServicio> findByIdSolicitudServicioOrderByNumeroAsc(Long idSolicitudServicio);

  /** El acuerdo cuya constancia lleva ese código. */
  Optional<AcuerdoServicio> findByCodigo(String codigo);

  /** Si después de ese número se aceptó otro. */
  boolean existsByIdSolicitudServicioAndNumeroGreaterThan(Long idSolicitudServicio, int numero);

  /** El acuerdo que rige: el de mayor número. */
  Optional<AcuerdoServicio> findFirstByIdSolicitudServicioOrderByNumeroDesc(
      Long idSolicitudServicio);
}
