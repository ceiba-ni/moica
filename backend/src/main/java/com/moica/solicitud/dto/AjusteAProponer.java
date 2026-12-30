package com.moica.solicitud.dto;

import com.moica.solicitud.entity.CondicionesDeServicio;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;

/**
 * Lo que un participante quiere cambiar del acuerdo vigente, y por qué.
 *
 * <p>Solo viaja lo que cambia: un dato nulo queda como está acordado. Por eso se puede ajustar el
 * precio cuando la hora ya pasó, y un horario nuevo siempre tiene que ser futuro.
 *
 * @param acuerdoVisto el número del acuerdo que tenía delante
 * @param revisionVista la última propuesta de cambio que tenía delante, 0 si no había
 */
public record AjusteAProponer(
    @NotNull @Positive Integer acuerdoVisto,
    @NotNull @PositiveOrZero Integer revisionVista,
    @Valid PrecioAProponer precio,
    @Future(message = "La fecha y la hora deben ser futuras.") OffsetDateTime fechaServicio,
    @Size(min = 1, message = "Escribí qué incluye el trabajo.") @Size(max = 3000) String alcance,
    @NotBlank(message = "Contá por qué proponés el cambio.") @Size(max = 500) String motivo) {

  public AjusteAProponer {
    alcance = alcance == null ? null : visible(alcance);
    motivo = motivo == null ? null : visible(motivo);
  }

  /** Las condiciones completas que quedarían si se acepta. */
  public CondicionesDeServicio sobre(CondicionesDeServicio vigentes) {
    return new CondicionesDeServicio(
        precio == null ? vigentes.importe() : precio.importe(),
        vigentes.moneda(),
        precio == null ? vigentes.unidad() : precio.unidadPrecio(),
        precio == null ? vigentes.unidadPersonalizada() : precio.unidadPersonalizada(),
        precio == null ? vigentes.cantidad() : precio.cantidad(),
        alcance == null ? vigentes.alcance() : alcance,
        fechaServicio == null ? vigentes.fechaServicio() : fechaServicio);
  }

  /** Un texto que no se ve no explica nada: se rechaza igual que uno vacío. */
  private static String visible(String texto) {
    return CondicionesDeServicio.comoSeLee(texto).isEmpty() ? "" : texto.strip();
  }
}
