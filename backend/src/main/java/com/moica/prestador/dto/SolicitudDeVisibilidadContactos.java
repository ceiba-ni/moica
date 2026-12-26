package com.moica.prestador.dto;

import com.moica.prestador.entity.VisibilidadContactos;
import jakarta.validation.constraints.NotNull;

/** Quién quiere el prestador que vea sus medios externos. */
public record SolicitudDeVisibilidadContactos(@NotNull VisibilidadContactos visibilidad) {}
