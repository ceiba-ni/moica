package com.moica.solicitud.dto;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.moica.servicio.entity.Moneda;
import com.moica.servicio.entity.UnidadPrecio;
import com.moica.solicitud.entity.AjusteDeAcuerdo;
import com.moica.solicitud.entity.CondicionesDeServicio;
import com.moica.solicitud.entity.EstadoAjuste;
import java.math.BigDecimal;
import java.time.OffsetDateTime;

/**
 * La última propuesta de cambio, con las condiciones completas que quedarían.
 *
 * <p>{@code total} es nulo si es una tarifa sin cantidad y viaja como texto, igual que en la oferta
 * y en el acuerdo con el que se compara.
 */
public record DatosDeAjuste(
    int revision,
    Long idAutor,
    EstadoAjuste estado,
    String motivo,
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

  public static DatosDeAjuste de(AjusteDeAcuerdo ajuste) {
    CondicionesDeServicio condiciones = ajuste.getCondiciones();
    return new DatosDeAjuste(
        ajuste.getRevision(),
        ajuste.getIdAutor(),
        ajuste.getEstado(),
        ajuste.getMotivo(),
        condiciones.importe(),
        condiciones.moneda(),
        condiciones.unidad(),
        condiciones.unidadPersonalizada(),
        condiciones.cantidad(),
        condiciones.total(),
        condiciones.alcance(),
        condiciones.fechaServicio(),
        ajuste.getFechaPropuesta(),
        ajuste.getFechaRespuesta());
  }
}
