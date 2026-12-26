package com.moica.servicio.service;

import com.moica.catalogo.service.ClaveDeEtiqueta;
import com.moica.catalogo.service.EquivalenciasDeEtiquetasService;
import com.moica.servicio.dto.EtiquetaGuardada;
import com.moica.servicio.dto.EtiquetaPropia;
import com.moica.servicio.entity.EtiquetaServicioPublicado;
import com.moica.servicio.repository.EtiquetaServicioPublicadoRepository;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Etiquetas de los servicios: leerlas agrupadas, sustituirlas y sugerirlas.
 *
 * <p><b>No autoriza.</b> Quien lo invoca ya comprobó de quién es el servicio o que es público.
 */
@Service
public class EtiquetasDeServicioService {

  /** Prestadores distintos que hacen de un término nuevo una sugerencia (#115, 94.2 C). */
  static final int PRESTADORES_PARA_SUGERIR = 5;

  static final int MAXIMO_DE_SUGERENCIAS = 8;

  /** Con una sola letra casi todo coincide y la lista no ayuda a nadie. */
  private static final int MINIMO_PARA_SUGERIR = 2;

  private static final int MINIMO_EN_MEDIO = 3;

  private final EtiquetaServicioPublicadoRepository etiquetas;
  private final EquivalenciasDeEtiquetasService equivalencias;

  public EtiquetasDeServicioService(
      EtiquetaServicioPublicadoRepository etiquetas,
      EquivalenciasDeEtiquetasService equivalencias) {
    this.etiquetas = etiquetas;
    this.equivalencias = equivalencias;
  }

  /** Las de cada servicio como las ve su propietario. Un servicio sin etiquetas no aparece. */
  @Transactional(readOnly = true)
  public Map<Long, List<EtiquetaPropia>> propiasDe(Collection<Long> idsServicio) {
    if (idsServicio.isEmpty()) {
      return Map.of();
    }
    return etiquetas.leerConGrupo(idsServicio).stream()
        .collect(
            Collectors.groupingBy(
                EtiquetaGuardada::idServicioPublicado,
                Collectors.collectingAndThen(Collectors.toList(), ReglasDeEtiquetas::agrupar)));
  }

  /** Las que se muestran de un servicio: una grafía por grupo, en su orden. */
  @Transactional(readOnly = true)
  public List<String> visiblesDe(Long idServicio) {
    return ReglasDeEtiquetas.agrupar(etiquetas.leerConGrupo(List.of(idServicio))).stream()
        .map(EtiquetaPropia::texto)
        .toList();
  }

  /**
   * Deja el servicio con la lista pedida. Debe invocarse con su fila ya reservada.
   *
   * <p>Pedir lo que ya se muestra no escribe nada: así se conservan las otras grafías de un grupo
   * que se unió después. Cualquier cambio deja una fila por grupo.
   *
   * @return si algo cambió
   */
  @Transactional(propagation = Propagation.MANDATORY)
  public boolean sustituir(Long idServicio, List<String> pedidas) {
    List<ReglasDeEtiquetas.Escrita> escritas = ReglasDeEtiquetas.leer(pedidas);
    List<ReglasDeEtiquetas.Escrita> nuevas =
        ReglasDeEtiquetas.unaPorGrupo(
            escritas,
            equivalencias.de(
                escritas.stream()
                    .map(ReglasDeEtiquetas.Escrita::clave)
                    .collect(Collectors.toSet())));

    List<EtiquetaGuardada> guardadas = etiquetas.leerConGrupo(List.of(idServicio));
    List<String> visibles =
        ReglasDeEtiquetas.agrupar(guardadas).stream().map(EtiquetaPropia::texto).toList();
    if (visibles.equals(nuevas.stream().map(ReglasDeEtiquetas.Escrita::texto).toList())) {
      return false;
    }

    ReglasDeEtiquetas.exigirAdmisibles(
        nuevas, guardadas.stream().map(EtiquetaGuardada::texto).collect(Collectors.toSet()));

    etiquetas.retirarDe(idServicio);
    List<EtiquetaServicioPublicado> filas = new ArrayList<>();
    for (ReglasDeEtiquetas.Escrita nueva : nuevas) {
      filas.add(
          new EtiquetaServicioPublicado(
              idServicio, (short) (filas.size() + 1), nueva.texto(), nueva.clave()));
    }
    etiquetas.saveAll(filas);
    return true;
  }

  /** La grafía con la que cada servicio coincide con esas claves, si coincide con alguna. */
  @Transactional(readOnly = true)
  public Map<Long, String> coincidentesEn(Collection<Long> idsServicio, Set<String> claves) {
    if (idsServicio.isEmpty() || claves.isEmpty()) {
      return Map.of();
    }
    return etiquetas
        .findByIdServicioPublicadoInAndClaveInOrderByPosicionAsc(idsServicio, claves)
        .stream()
        .collect(
            Collectors.toMap(
                EtiquetaServicioPublicado::getIdServicioPublicado,
                EtiquetaServicioPublicado::getTexto,
                (primera, siguiente) -> primera));
  }

  /** Nombres sugeridos para lo que alguien está escribiendo, los más cercanos primero. */
  @Transactional(readOnly = true)
  public List<String> sugerir(String escrito) {
    String clave = ClaveDeEtiqueta.de(ClaveDeEtiqueta.limpiar(escrito == null ? "" : escrito));
    if (clave.length() < MINIMO_PARA_SUGERIR) {
      return List.of();
    }
    // Lo escrito se busca tal cual: sus % y _ no son comodines.
    String literal = clave.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    // Dos letras en medio de una palabra coinciden con casi todo: solo cuentan al empezarla.
    String dentro = (clave.length() < MINIMO_EN_MEDIO ? "% " : "%") + literal + "%";
    return etiquetas.sugerir(
        clave, literal + "%", dentro, PRESTADORES_PARA_SUGERIR, MAXIMO_DE_SUGERENCIAS);
  }
}
