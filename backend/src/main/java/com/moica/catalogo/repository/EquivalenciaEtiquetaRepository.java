package com.moica.catalogo.repository;

import com.moica.catalogo.entity.EquivalenciaEtiqueta;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EquivalenciaEtiquetaRepository
    extends JpaRepository<EquivalenciaEtiqueta, String> {

  List<EquivalenciaEtiqueta> findByClaveIn(Collection<String> claves);

  List<EquivalenciaEtiqueta> findByClaveCanonica(String claveCanonica);
}
