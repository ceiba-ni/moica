package com.moica.solicitud.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

/** La propuesta de cambio que la persona tiene delante al aceptarla, rechazarla o retirarla. */
public record RevisionDeAjuste(@NotNull @Positive Integer revision) {}
