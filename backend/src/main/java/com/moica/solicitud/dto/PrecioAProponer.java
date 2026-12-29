package com.moica.solicitud.dto;

import com.moica.servicio.dto.SolicitudDeServicio;
import com.moica.servicio.entity.UnidadPrecio;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

/** El precio nuevo de un cambio. Va entero: un importe sin su unidad no dice cuánto se cobra. */
public record PrecioAProponer(
    @NotNull(message = "Escribí el importe en córdobas.") @DecimalMin(value = "0.01", message = "El importe debe ser mayor que cero.") @Digits(
            integer = 10,
            fraction = 2,
            message = "El importe admite hasta 9999999999.99, con dos decimales como máximo.")
        BigDecimal importe,
    @NotNull(message = "Elegí por qué unidad cobrás.") UnidadPrecio unidadPrecio,
    @Size(max = SolicitudDeServicio.MAXIMO_DE_UNIDAD) String unidadPersonalizada,
    @DecimalMin(value = "0.01", message = "La cantidad debe ser mayor que cero.") @Digits(
            integer = 8,
            fraction = 2,
            message = "La cantidad admite hasta 99999999.99, con dos decimales como máximo.")
        BigDecimal cantidad) {

  public PrecioAProponer {
    unidadPersonalizada = SolicitudDeServicio.unaLinea(unidadPersonalizada);
  }
}
