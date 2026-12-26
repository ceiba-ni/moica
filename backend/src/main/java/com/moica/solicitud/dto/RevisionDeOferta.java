package com.moica.solicitud.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

/** La revisión que la persona tiene delante al aceptar o rechazar una oferta. */
public record RevisionDeOferta(@NotNull @Positive Integer revision) {}
