package com.moica.moderacion.dto;

import java.time.OffsetDateTime;

/**
 * Lo que recibe quien reporta un comentario publicado.
 *
 * <p>No repite {@link DatosDeCasoModeracion}: aquel nombra a la persona reportada y su solicitud, y
 * aquí eso le pondría autor a un comentario anónimo.
 */
public record AcuseDeReporteDeComentario(Long idCasoModeracion, OffsetDateTime fechaApertura) {}
