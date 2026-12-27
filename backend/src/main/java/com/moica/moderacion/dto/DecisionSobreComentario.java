package com.moica.moderacion.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Por qué se retira o se vuelve a mostrar un comentario. Queda en el historial del caso. */
public record DecisionSobreComentario(
    @NotBlank(message = "Escribe el motivo de esta decisión.") @Size(max = 2000, message = "El motivo no puede pasar de 2000 caracteres.") String motivo) {

  public DecisionSobreComentario {
    motivo = motivo == null ? null : motivo.strip();
  }
}
