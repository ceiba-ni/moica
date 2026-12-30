package com.moica.catalogo.service;

import com.moica.catalogo.dto.ClasificacionDeServicio;
import com.moica.catalogo.dto.DatosDeCategoriaServicio;
import com.moica.catalogo.dto.DatosDeSubcategoriaServicio;
import com.moica.catalogo.entity.CategoriaServicio;
import com.moica.catalogo.repository.CategoriaServicioRepository;
import com.moica.catalogo.repository.SubcategoriaServicioRepository;
import com.moica.comun.error.ErrorDeAplicacion;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Lecturas del catálogo de categorías de servicio.
 *
 * <p>El catálogo no se administra desde la API: sus filas llegan por migraciones versionadas. Este
 * servicio solo publica la taxonomía y describe una clasificación ya elegida.
 */
@Service
public class CatalogoDeServiciosService {

  private static final String OTROS = "Otros";

  private final CategoriaServicioRepository categorias;
  private final SubcategoriaServicioRepository subcategorias;

  public CatalogoDeServiciosService(
      CategoriaServicioRepository categorias, SubcategoriaServicioRepository subcategorias) {
    this.categorias = categorias;
    this.subcategorias = subcategorias;
  }

  /** Categorías con sus subcategorías, en orden alfabético determinista. */
  @Transactional(readOnly = true)
  public List<DatosDeCategoriaServicio> categorias() {
    return categorias.findAllByOrderByNombreAscIdCategoriaServicioAsc().stream()
        .map(this::conSubcategorias)
        .toList();
  }

  /**
   * Describe una clasificación ya guardada: la subcategoría con su categoría y, si la hay, la
   * secundaria.
   *
   * <p>Devuelve vacío cuando la subcategoría no existe.
   */
  @Transactional(readOnly = true)
  public Optional<ClasificacionDeServicio> describir(
      Integer idSubcategoriaServicio, Short idCategoriaSecundaria) {
    return principal(idSubcategoriaServicio)
        .map(
            clasificacion ->
                idCategoriaSecundaria == null
                    ? clasificacion
                    // La clave foránea garantiza que la categoría existe.
                    : clasificacion.conSecundaria(
                        categorias.findById(idCategoriaSecundaria).orElseThrow()));
  }

  /**
   * Lee de una vez lo que {@link #describir} va a necesitar para varios servicios.
   *
   * <p>Solo sirve dentro de la transacción de quien llama: lo leído queda en ella y describir cada
   * uno ya no consulta la base.
   */
  @Transactional(propagation = Propagation.MANDATORY, readOnly = true)
  public void precargar(Collection<Integer> idsSubcategoria) {
    subcategorias.findAllById(idsSubcategoria);
    categorias.findAll();
  }

  /**
   * La clasificación elegida al publicar o editar un servicio.
   *
   * @param idCategoriaSecundaria {@code null} cuando no se eligió ninguna
   * @throws ErrorDeAplicacion si algo no existe o la secundaria repite la principal
   */
  @Transactional(readOnly = true)
  public ClasificacionDeServicio exigirClasificacion(
      Integer idSubcategoriaServicio, Short idCategoriaSecundaria) {
    ClasificacionDeServicio clasificacion =
        principal(idSubcategoriaServicio)
            .orElseThrow(
                () ->
                    rechazo(
                        "SUBCATEGORIA_NO_DISPONIBLE",
                        "La subcategoría elegida no está disponible en Moica."));
    if (idCategoriaSecundaria == null) {
      return clasificacion;
    }
    if (idCategoriaSecundaria.equals(clasificacion.idCategoriaServicio())) {
      throw rechazo(
          "CATEGORIA_SECUNDARIA_REPETIDA",
          "La categoría secundaria debe ser distinta de la principal.");
    }
    return categorias
        .findById(idCategoriaSecundaria)
        .map(clasificacion::conSecundaria)
        .orElseThrow(
            () ->
                rechazo(
                    "CATEGORIA_SECUNDARIA_NO_DISPONIBLE",
                    "La categoría secundaria elegida no está disponible en Moica."));
  }

  private Optional<ClasificacionDeServicio> principal(Integer idSubcategoriaServicio) {
    return subcategorias
        .findById(idSubcategoriaServicio)
        .flatMap(
            subcategoria ->
                categorias
                    .findById(subcategoria.getIdCategoriaServicio())
                    .map(categoria -> ClasificacionDeServicio.de(categoria, subcategoria)));
  }

  private static ErrorDeAplicacion rechazo(String codigo, String mensaje) {
    return new ErrorDeAplicacion(HttpStatus.BAD_REQUEST, codigo, mensaje);
  }

  private DatosDeCategoriaServicio conSubcategorias(CategoriaServicio categoria) {
    return DatosDeCategoriaServicio.de(
        categoria,
        subcategorias
            .findByIdCategoriaServicioOrderByNombreAscIdSubcategoriaServicioAsc(
                categoria.getIdCategoriaServicio())
            .stream()
            // «Otros» cierra la lista, no queda en medio del orden alfabético.
            .sorted(Comparator.comparing(subcategoria -> OTROS.equals(subcategoria.getNombre())))
            .map(DatosDeSubcategoriaServicio::de)
            .toList());
  }
}
