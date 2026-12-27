package com.moica.solicitud.dto;

import java.time.OffsetDateTime;

/**
 * Lo único que se responde a cualquiera que presente el código de una constancia.
 *
 * <p>Sin nombres, montos, servicio ni número de solicitud: el código viaja en un papel que puede
 * acabar en manos de cualquiera.
 *
 * @param fechaAcuerdo cuándo se aceptó el acuerdo de esa constancia
 * @param hayUnoPosterior si después se aceptó otro; no dice cuál ni qué cambió
 */
public record CodigoReconocido(
    String codigo, OffsetDateTime fechaAcuerdo, boolean hayUnoPosterior) {}
