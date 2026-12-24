package com.moica.solicitud.repository;

import com.moica.solicitud.entity.EstadoPeticionContacto;
import com.moica.solicitud.entity.PeticionContacto;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PeticionContactoRepository extends JpaRepository<PeticionContacto, Long> {

  boolean existsByIdSolicitudServicioAndEstado(
      Long idSolicitudServicio, EstadoPeticionContacto estado);

  Optional<PeticionContacto> findFirstByIdSolicitudServicioOrderByIdPeticionContactoDesc(
      Long idSolicitudServicio);

  /** Lo último que le respondieron a una persona, para saber si puede volver a pedirlo. */
  Optional<PeticionContacto>
      findFirstByIdSolicitudServicioAndIdSolicitanteOrderByIdPeticionContactoDesc(
          Long idSolicitudServicio, Long idSolicitante);

  Optional<PeticionContacto> findByIdPeticionContactoAndIdSolicitudServicio(
      Long idPeticionContacto, Long idSolicitudServicio);
}
