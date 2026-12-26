package com.moica.catalogo.service;

import com.moica.catalogo.entity.EquivalenciaEtiqueta;
import com.moica.catalogo.repository.EquivalenciaEtiquetaRepository;
import java.util.Collection;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Qué grafías cuentan como una sola etiqueta.
 *
 * <p>El <em>grupo</em> de una etiqueta es su clave canónica si Moica declaró una equivalencia, o su
 * propia clave si no. El cupo, lo que se muestra y la búsqueda trabajan con grupos.
 */
@Service
public class EquivalenciasDeEtiquetasService {

  private final EquivalenciaEtiquetaRepository equivalencias;

  public EquivalenciasDeEtiquetasService(EquivalenciaEtiquetaRepository equivalencias) {
    this.equivalencias = equivalencias;
  }

  /** Todas las equivalencias, de la clave de cada grafía a su clave canónica. */
  @Transactional(readOnly = true)
  public Map<String, String> todas() {
    return new TreeMap<>(porClave(equivalencias.findAll()));
  }

  /** Las equivalencias que existan para esas claves. Una clave ausente es su propio grupo. */
  @Transactional(readOnly = true)
  public Map<String, String> de(Collection<String> claves) {
    return claves.isEmpty() ? Map.of() : porClave(equivalencias.findByClaveIn(claves));
  }

  /**
   * Las claves con las que hay que buscar lo que alguien escribió: la suya y todas las del grupo.
   *
   * @return vacío si lo escrito no contiene ninguna etiqueta, por ejemplo «#»
   */
  @Transactional(readOnly = true)
  public Set<String> clavesDelGrupo(String escrito) {
    String clave = ClaveDeEtiqueta.de(ClaveDeEtiqueta.limpiar(escrito));
    if (clave.isEmpty()) {
      return Set.of();
    }
    String canonica =
        equivalencias.findById(clave).map(EquivalenciaEtiqueta::getClaveCanonica).orElse(clave);
    Set<String> claves =
        equivalencias.findByClaveCanonica(canonica).stream()
            .map(EquivalenciaEtiqueta::getClave)
            .collect(Collectors.toCollection(HashSet::new));
    claves.add(canonica);
    return claves;
  }

  private static Map<String, String> porClave(Collection<EquivalenciaEtiqueta> filas) {
    return filas.stream()
        .collect(
            Collectors.toMap(
                EquivalenciaEtiqueta::getClave, EquivalenciaEtiqueta::getClaveCanonica));
  }
}
