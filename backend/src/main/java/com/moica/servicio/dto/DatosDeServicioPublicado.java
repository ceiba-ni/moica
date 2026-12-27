package com.moica.servicio.dto;

import com.moica.catalogo.dto.ClasificacionDeServicio;
import com.moica.servicio.entity.EstadoServicio;
import com.moica.servicio.entity.ModalidadPrecio;
import com.moica.servicio.entity.Moneda;
import com.moica.servicio.entity.ServicioPublicado;
import com.moica.servicio.entity.UnidadPrecio;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;

/** Vista del servicio que recibe su propietario, con clasificación e imágenes. */
public record DatosDeServicioPublicado(
    Long idServicioPublicado,
    String nombre,
    String descripcion,
    BigDecimal precioReferencia,
    Moneda moneda,
    ModalidadPrecio modalidadPrecio,
    UnidadPrecio unidadPrecio,
    String unidadPersonalizada,
    Boolean precioNegociable,
    EstadoServicio estado,
    Short idCategoriaServicio,
    String nombreCategoria,
    Integer idSubcategoriaServicio,
    String nombreSubcategoria,
    Short idCategoriaSecundaria,
    String nombreCategoriaSecundaria,
    List<EtiquetaPropia> etiquetas,
    List<DatosDeImagenDeServicio> imagenes,
    OffsetDateTime fechaCreacion,
    OffsetDateTime fechaActualizacion) {

  public DatosDeServicioPublicado {
    etiquetas = List.copyOf(etiquetas);
    imagenes = List.copyOf(imagenes);
  }

  public static DatosDeServicioPublicado de(
      ServicioPublicado servicio,
      ClasificacionDeServicio clasificacion,
      List<EtiquetaPropia> etiquetas,
      List<DatosDeImagenDeServicio> imagenes) {
    return new DatosDeServicioPublicado(
        servicio.getIdServicioPublicado(),
        servicio.getNombre(),
        servicio.getDescripcion(),
        servicio.getPrecio().importe(),
        servicio.getPrecio().moneda(),
        servicio.getPrecio().modalidad(),
        servicio.getPrecio().unidad(),
        servicio.getPrecio().unidadPersonalizada(),
        servicio.getPrecio().negociable(),
        servicio.getEstado(),
        clasificacion.idCategoriaServicio(),
        clasificacion.nombreCategoria(),
        clasificacion.idSubcategoriaServicio(),
        clasificacion.nombreSubcategoria(),
        clasificacion.idCategoriaSecundaria(),
        clasificacion.nombreCategoriaSecundaria(),
        etiquetas,
        imagenes,
        servicio.getFechaCreacion(),
        servicio.getFechaActualizacion());
  }
}
