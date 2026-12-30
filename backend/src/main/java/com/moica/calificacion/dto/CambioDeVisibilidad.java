package com.moica.calificacion.dto;

import com.moica.calificacion.entity.VisibilidadComentario;
import jakarta.validation.constraints.NotNull;

/**
 * Lo que el autor envía para decidir quién lee un comentario que ya escribió.
 *
 * @param revision la {@code revisionVisibilidad} que el autor estaba viendo. Se exige para
 *     publicar; volver a privado se acepta siempre
 */
public record CambioDeVisibilidad(@NotNull VisibilidadComentario visibilidad, Integer revision) {}
