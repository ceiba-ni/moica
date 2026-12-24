package com.moica.servicio.dto;

import com.moica.servicio.entity.ModalidadPrecio;
import com.moica.servicio.entity.Moneda;
import com.moica.servicio.entity.PrecioDeServicio;
import com.moica.servicio.entity.UnidadPrecio;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.util.Objects;
import tools.jackson.databind.annotation.JsonDeserialize;

/**
 * Un precio publicado, con los mismos nombres que llevan las tarjetas y el detalle.
 *
 * <p>Sale en las respuestas y también entra al enviar una solicitud, para decir qué precio tenía a
 * la vista quien la envía. Lo que entra solo se compara con {@link #describe}: nunca se guarda.
 */
public record DatosDePrecio(
    BigDecimal precioReferencia,
    @NotNull @JsonDeserialize(using = DatoEstricto.class) Moneda moneda,
    @NotNull @JsonDeserialize(using = DatoEstricto.class) ModalidadPrecio modalidadPrecio,
    @JsonDeserialize(using = DatoEstricto.class) UnidadPrecio unidadPrecio,
    @JsonDeserialize(using = DatoEstricto.class) String unidadPersonalizada,
    @JsonDeserialize(using = DatoEstricto.class) Boolean precioNegociable) {

  public static DatosDePrecio de(PrecioDeServicio precio) {
    return new DatosDePrecio(
        precio.importe(),
        precio.moneda(),
        precio.modalidad(),
        precio.unidad(),
        precio.unidadPersonalizada(),
        precio.negociable());
  }

  /**
   * Si este es exactamente ese precio.
   *
   * <p>C$800 fijo por trabajo, desde C$800 y C$800 por hora comparten cifra y no son lo mismo:
   * cuentan importe con centavos, moneda, modalidad, unidad y preferencia. La categoría no
   * interviene.
   */
  public boolean describe(PrecioDeServicio precio) {
    boolean mismoImporte =
        precioReferencia == null ? precio.importe() == null : precio.tieneImporte(precioReferencia);
    DatosDePrecio otro = de(precio);
    return mismoImporte
        && moneda == otro.moneda
        && modalidadPrecio == otro.modalidadPrecio
        && unidadPrecio == otro.unidadPrecio
        && Objects.equals(unidadPersonalizada, otro.unidadPersonalizada)
        && Objects.equals(precioNegociable, otro.precioNegociable);
  }
}
