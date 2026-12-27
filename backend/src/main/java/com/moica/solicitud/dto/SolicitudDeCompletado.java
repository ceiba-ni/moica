package com.moica.solicitud.dto;

import jakarta.validation.constraints.Positive;

/**
 * Lo que el prestador tenía delante al marcar el servicio como completado.
 *
 * @param acuerdoVisto el número del acuerdo que cierra; nulo solo si la solicitud no tiene ninguno
 * @param cambioADescartar la revisión del cambio pendiente que confirmó descartar, o nulo
 */
public record SolicitudDeCompletado(
    @Positive Integer acuerdoVisto, @Positive Integer cambioADescartar) {}
