package com.moica.solicitud.dto;

import com.moica.servicio.dto.SolicitudDeServicio;
import com.moica.servicio.entity.Moneda;
import com.moica.servicio.entity.UnidadPrecio;
import com.moica.solicitud.entity.CondicionesDeServicio;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.OffsetDateTime;

/**
 * Las condiciones que propone un participante.
 *
 * <p>{@code revisionVista} es la revisión que tenía delante, 0 si no había oferta: si ya hay otra,
 * no se sustituye a ciegas. La moneda no se elige: Moica opera en córdobas.
 */
public record OfertaAProponer(
    @NotNull @PositiveOrZero Integer revisionVista,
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
        BigDecimal cantidad,
    @NotBlank(message = "Escribí qué incluye el trabajo.") @Size(max = 3000) String alcance,
    @NotNull(message = "Indicá la fecha y la hora.") @Future(message = "La fecha y la hora deben ser futuras.") OffsetDateTime fechaServicio) {

  public OfertaAProponer {
    unidadPersonalizada = SolicitudDeServicio.unaLinea(unidadPersonalizada);
    // Un alcance que no se ve no dice qué incluye: se rechaza igual que uno vacío.
    alcance =
        alcance == null || CondicionesDeServicio.comoSeLee(alcance).isEmpty()
            ? ""
            : alcance.strip();
  }

  public CondicionesDeServicio condiciones() {
    return new CondicionesDeServicio(
        importe, Moneda.NIO, unidadPrecio, unidadPersonalizada, cantidad, alcance, fechaServicio);
  }
}
