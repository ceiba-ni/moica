package com.moica.constancia.repository;

import com.moica.constancia.entity.ConstanciaEmitida;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ConstanciaEmitidaRepository extends JpaRepository<ConstanciaEmitida, Long> {

  Optional<ConstanciaEmitida> findByCodigo(String codigo);
}
