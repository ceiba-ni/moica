package com.moica.solicitud.dto;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.moica.servicio.entity.Moneda;
import com.moica.servicio.entity.UnidadPrecio;
import com.moica.solicitud.entity.CondicionesDeServicio;
import com.moica.solicitud.entity.EstadoOferta;
import com.moica.solicitud.entity.OfertaSolicitud;
import java.math.BigDecimal;
import java.time.OffsetDateTime;

/**
 * La última revisión de la oferta de una solicitud.
 *
 * <p>{@code total} es nulo cuando el importe es una tarifa sin cantidad: no hay total que prometer.
 * Viaja como texto porque puede tener más cifras de las que un número de JavaScript conserva.
 */
public record DatosDeOferta(
    int revision,
    Long idAutor,
    EstadoOferta estado,
    BigDecimal importe,
    Moneda moneda,
    UnidadPrecio unidadPrecio,
    String unidadPersonalizada,
    BigDecimal cantidad,
    @JsonFormat(shape = JsonFormat.Shape.STRING) BigDecimal total,
    String alcance,
    OffsetDateTime fechaServicio,
    OffsetDateTime fechaPropuesta,
    OffsetDateTime fechaRespuesta) {

  public static DatosDeOferta de(OfertaSolicitud oferta) {
    CondicionesDeServicio condiciones = oferta.getCondiciones();
    return new DatosDeOferta(
        oferta.getRevision(),
        oferta.getIdAutor(),
        oferta.getEstado(),
        condiciones.importe(),
        condiciones.moneda(),
        condiciones.unidad(),
        condiciones.unidadPersonalizada(),
        condiciones.cantidad(),
        condiciones.total(),
        condiciones.alcance(),
        condiciones.fechaServicio(),
        oferta.getFechaPropuesta(),
        oferta.getFechaRespuesta());
  }
}
