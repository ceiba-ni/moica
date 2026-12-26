package com.moica.solicitud.repository;

import com.moica.solicitud.entity.AcuerdoServicio;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AcuerdoServicioRepository extends JpaRepository<AcuerdoServicio, Long> {

  Optional<AcuerdoServicio> findByIdSolicitudServicioAndNumero(
      Long idSolicitudServicio, int numero);
}
