package com.moica.servicio.repository;

import com.moica.servicio.entity.ImagenServicioPublicado;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ImagenServicioPublicadoRepository
    extends JpaRepository<ImagenServicioPublicado, Long> {

  List<ImagenServicioPublicado>
      findByIdServicioPublicadoOrderByOrdenVisualizacionAscIdImagenServicioPublicadoAsc(
          Long idServicioPublicado);

  /** Las de varios servicios en una sola consulta, cada una en el orden de su servicio. */
  List<ImagenServicioPublicado>
      findByIdServicioPublicadoInOrderByOrdenVisualizacionAscIdImagenServicioPublicadoAsc(
          Collection<Long> idsServicio);

  Optional<ImagenServicioPublicado> findByIdImagenServicioPublicadoAndIdServicioPublicado(
      Long idImagenServicioPublicado, Long idServicioPublicado);
}
