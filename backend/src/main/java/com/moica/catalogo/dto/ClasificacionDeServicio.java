package com.moica.catalogo.dto;

import com.moica.catalogo.entity.CategoriaServicio;
import com.moica.catalogo.entity.SubcategoriaServicio;

/**
 * Categoría principal, subcategoría y categoría secundaria de un servicio ya clasificado.
 *
 * <p>Lo usa la capacidad {@code servicio} para validar la subcategoría elegida y para mostrarla sin
 * repetir la consulta al catálogo.
 */
public record ClasificacionDeServicio(
    Short idCategoriaServicio,
    String nombreCategoria,
    Integer idSubcategoriaServicio,
    String nombreSubcategoria,
    Short idCategoriaSecundaria,
    String nombreCategoriaSecundaria) {

  public static ClasificacionDeServicio de(
      CategoriaServicio categoria, SubcategoriaServicio subcategoria) {
    return new ClasificacionDeServicio(
        categoria.getIdCategoriaServicio(),
        categoria.getNombre(),
        subcategoria.getIdSubcategoriaServicio(),
        subcategoria.getNombre(),
        null,
        null);
  }

  public ClasificacionDeServicio conSecundaria(CategoriaServicio secundaria) {
    return new ClasificacionDeServicio(
        idCategoriaServicio,
        nombreCategoria,
        idSubcategoriaServicio,
        nombreSubcategoria,
        secundaria.getIdCategoriaServicio(),
        secundaria.getNombre());
  }
}
