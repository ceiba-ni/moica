package com.moica.constancia.dto;

import java.time.OffsetDateTime;

/**
 * Lo único que se responde a cualquiera que presente el código de una constancia.
 *
 * <p>Sin nombres, montos, servicio, estado ni número de solicitud: el código viaja en un papel que
 * puede acabar en manos de cualquiera.
 *
 * @param fechaEmision cuándo se emitió esa constancia
 * @param fechaAcuerdo cuándo se aceptó el acuerdo que da por vigente
 * @param hayUnoPosterior si después se aceptó otro; no dice cuál ni qué cambió
 */
public record CodigoReconocido(
    String codigo,
    OffsetDateTime fechaEmision,
    OffsetDateTime fechaAcuerdo,
    boolean hayUnoPosterior) {}
