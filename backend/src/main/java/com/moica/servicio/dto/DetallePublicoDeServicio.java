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
 * Detalle público de un servicio visible.
 *
 * <p>{@code admiteContratacion} avisa si hoy se podría solicitar. No revela contactos.
 *
 * <p>{@code reputacionPrestador} es el agregado de quien publica el servicio, con su promedio, su
 * cantidad y su desglose por estrellas. No lleva comentarios ni identidades de quienes calificaron:
 * en público solo sale el agregado.
 *
 * <p>{@code etiquetas} trae una grafía por grupo de equivalentes, en el orden del prestador.
 */
public record DetallePublicoDeServicio(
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
    List<String> etiquetas,
    List<DatosDeImagenDeServicio> imagenes,
    boolean admiteContratacion,
    DatosPublicosDePrestador prestador,
    ReputacionPorRol reputacionPrestador) {

  public DetallePublicoDeServicio {
    etiquetas = List.copyOf(etiquetas);
    imagenes = List.copyOf(imagenes);
  }

  public static DetallePublicoDeServicio de(
      ServicioPublicado servicio,
      ClasificacionDeServicio clasificacion,
      List<String> etiquetas,
      List<DatosDeImagenDeServicio> imagenes,
      DatosPublicosDePrestador prestador,
      ReputacionPorRol reputacionPrestador) {
    return new DetallePublicoDeServicio(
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
        etiquetas,
        imagenes,
        true,
        prestador,
        reputacionPrestador);
  }
}
