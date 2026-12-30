package com.moica.solicitud.dto;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.moica.servicio.entity.Moneda;
import com.moica.servicio.entity.UnidadPrecio;
import com.moica.solicitud.entity.AcuerdoServicio;
import com.moica.solicitud.entity.CondicionesDeServicio;
import java.math.BigDecimal;
import java.time.OffsetDateTime;

/**
 * Un acuerdo aceptado, completo: no hace falta la oferta ni el anuncio para reconstruirlo.
 *
 * @param revisionAceptada la revisión de la oferta en el primero; la del cambio en los siguientes
 * @param nombreCliente cómo se llamaba la cuenta al aceptar; nulo si no se registró
 * @param nombrePrestador el nombre público de ese momento; nulo si no se registró
 * @param motivo por qué cambió el acuerdo anterior; nulo en el primero
 */
public record DatosDeAcuerdo(
    Long idAcuerdoServicio,
    int numero,
    Long idCliente,
    String nombreCliente,
    Long idPrestador,
    String nombrePrestador,
    Long idAutor,
    Long idAceptante,
    int revisionAceptada,
    String nombreServicio,
    BigDecimal importe,
    Moneda moneda,
    UnidadPrecio unidadPrecio,
    String unidadPersonalizada,
    BigDecimal cantidad,
    @JsonFormat(shape = JsonFormat.Shape.STRING) BigDecimal total,
    String alcance,
    OffsetDateTime fechaServicio,
    String motivo,
    OffsetDateTime fechaPropuesta,
    OffsetDateTime fechaAceptacion) {

  public static DatosDeAcuerdo de(AcuerdoServicio acuerdo) {
    CondicionesDeServicio condiciones = acuerdo.getCondiciones();
    return new DatosDeAcuerdo(
        acuerdo.getIdAcuerdoServicio(),
        acuerdo.getNumero(),
        acuerdo.getPartes().idCliente(),
        acuerdo.getPartes().nombreCliente(),
        acuerdo.getPartes().idPrestador(),
        acuerdo.getPartes().nombrePrestador(),
        acuerdo.getIdAutor(),
        acuerdo.getIdAceptante(),
        acuerdo.getRevisionAceptada(),
        acuerdo.getNombreServicio(),
        condiciones.importe(),
        condiciones.moneda(),
        condiciones.unidad(),
        condiciones.unidadPersonalizada(),
        condiciones.cantidad(),
        condiciones.total(),
        condiciones.alcance(),
        condiciones.fechaServicio(),
        acuerdo.getMotivo(),
        acuerdo.getFechaPropuesta(),
        acuerdo.getFechaAceptacion());
  }
}
