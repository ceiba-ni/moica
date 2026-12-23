package com.moica.servicio.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import java.math.BigDecimal;

/**
 * Precio publicado de un servicio, tal como lo guarda la base.
 *
 * <p>{@code modalidadIndicada} es nula si no hay importe y también en los importes anteriores a
 * {@code V32}. Fuera de la persistencia se lee {@link #modalidad()}, que siempre tiene valor.
 * {@code negociable} es informativo y no condiciona ninguna otra regla.
 */
@Embeddable
public record PrecioDeServicio(
    @Column(name = "precio_referencia", precision = 12, scale = 2) BigDecimal importe,
    @Enumerated(EnumType.STRING) @Column(name = "moneda", nullable = false, length = 3)
        Moneda moneda,
    @Enumerated(EnumType.STRING) @Column(name = "modalidad_precio", length = 30)
        ModalidadPrecio modalidadIndicada,
    @Enumerated(EnumType.STRING) @Column(name = "unidad_precio", length = 30) UnidadPrecio unidad,
    @Column(name = "unidad_personalizada", length = 30) String unidadPersonalizada,
    @Column(name = "precio_negociable") Boolean negociableIndicado) {

  public static PrecioDeServicio aConvenir() {
    return new PrecioDeServicio(null, Moneda.NIO, null, null, null, null);
  }

  public ModalidadPrecio modalidad() {
    if (modalidadIndicada != null) {
      return modalidadIndicada;
    }
    return importe == null ? ModalidadPrecio.A_CONVENIR : ModalidadPrecio.REFERENCIA;
  }

  /** A convenir es negociable por definición. Nulo en una referencia: nadie lo indicó. */
  public Boolean negociable() {
    return modalidad() == ModalidadPrecio.A_CONVENIR ? Boolean.TRUE : negociableIndicado;
  }

  public boolean tieneImporte(BigDecimal otro) {
    return importe != null && otro != null && importe.compareTo(otro) == 0;
  }
}
