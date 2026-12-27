package com.moica.servicio.dto;

import com.moica.calificacion.dto.ReputacionPorRol;
import com.moica.catalogo.dto.ClasificacionDeServicio;
import com.moica.prestador.dto.DatosPublicosDePrestador;
import com.moica.servicio.entity.ModalidadPrecio;
import com.moica.servicio.entity.Moneda;
import com.moica.servicio.entity.ServicioPublicado;
import com.moica.servicio.entity.UnidadPrecio;
import java.math.BigDecimal;
import java.util.List;

/**
 * Tarjeta pública de un servicio visible en el descubrimiento.
 *
 * <p>{@code reputacionPrestador} es del prestador que publica, no de este servicio: no existe una
 * reputación por servicio. Todas las tarjetas de un mismo prestador llevan por tanto el mismo
 * agregado, y su promedio es nulo mientras nadie lo haya calificado.
 *
 * <p>{@code etiquetaCoincidente} solo llega cuando una etiqueta explica por qué este servicio está
 * en el resultado. No es la lista de etiquetas, que vive en el detalle.
 */
public record ResumenPublicoDeServicio(
    Long idServicioPublicado,
    String nombre,
    String descripcion,
    BigDecimal precioReferencia,
    Moneda moneda,
    ModalidadPrecio modalidadPrecio,
    UnidadPrecio unidadPrecio,
    String unidadPersonalizada,
    Boolean precioNegociable,
    Short idCategoriaServicio,
    String nombreCategoria,
    Integer idSubcategoriaServicio,
    String nombreSubcategoria,
    Short idCategoriaSecundaria,
    String nombreCategoriaSecundaria,
    String etiquetaCoincidente,
    DatosDeImagenDeServicio imagenPrincipal,
    DatosPublicosDePrestador prestador,
    ReputacionPorRol reputacionPrestador) {

  public static ResumenPublicoDeServicio de(
      ServicioPublicado servicio,
      ClasificacionDeServicio clasificacion,
      String etiquetaCoincidente,
      List<DatosDeImagenDeServicio> imagenes,
      DatosPublicosDePrestador prestador,
      ReputacionPorRol reputacionPrestador) {
    return new ResumenPublicoDeServicio(
        servicio.getIdServicioPublicado(),
        servicio.getNombre(),
        servicio.getDescripcion(),
        servicio.getPrecio().importe(),
        servicio.getPrecio().moneda(),
        servicio.getPrecio().modalidad(),
        servicio.getPrecio().unidad(),
        servicio.getPrecio().unidadPersonalizada(),
        servicio.getPrecio().negociable(),
        clasificacion.idCategoriaServicio(),
        clasificacion.nombreCategoria(),
        clasificacion.idSubcategoriaServicio(),
        clasificacion.nombreSubcategoria(),
        clasificacion.idCategoriaSecundaria(),
        clasificacion.nombreCategoriaSecundaria(),
        etiquetaCoincidente,
        imagenes.isEmpty() ? null : imagenes.get(0),
        prestador,
        reputacionPrestador);
  }
}
