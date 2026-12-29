package com.moica.constancia.dto;

import com.moica.solicitud.dto.DatosDeAcuerdo;
import com.moica.solicitud.entity.EstadoSolicitud;

/**
 * Lo que dice una constancia, para que una de las dos partes lo compare con la copia.
 *
 * @param estadoAlEmitir el que quedó impreso; la solicitud pudo cerrarse después
 */
public record AcuerdoDeUnCodigo(
    Long idSolicitudServicio, EstadoSolicitud estadoAlEmitir, DatosDeAcuerdo acuerdo) {}
