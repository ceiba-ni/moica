package com.moica.solicitud.dto;

import com.moica.solicitud.entity.EstadoSolicitud;
import com.moica.solicitud.entity.SolicitudServicio;
import java.time.LocalDate;
import java.time.OffsetDateTime;

/**
 * Fila de una bandeja: lo suficiente para reconocer la solicitud sin su historial.
 *
 * <p>Lleva la última oferta, nula si no hay, para comparar prestadores sin abrir cada solicitud.
 * Después de contratar rige {@code acuerdo}, y {@code ajuste} dice si hay un cambio por responder.
 */
public record ResumenDeSolicitudServicio(
    Long idSolicitudServicio,
    Long idServicioPublicado,
    String nombreServicio,
    Long idCliente,
    String nombreCliente,
    Long idPrestador,
    String nombrePublicoPrestador,
    Integer idMunicipio,
    String nombreMunicipio,
    EstadoSolicitud estadoActual,
    LocalDate fechaPreferida,
    OffsetDateTime fechaCreacion,
    boolean tieneChat,
    DatosDeOferta oferta,
    DatosDeAcuerdo acuerdo,
    DatosDeAjuste ajuste) {

  public static ResumenDeSolicitudServicio de(
      SolicitudServicio solicitud,
      String nombreServicio,
      String nombreCliente,
      Long idPrestador,
      String nombrePublicoPrestador,
      String nombreMunicipio,
      boolean tieneChat,
      DatosDeOferta oferta,
      DatosDeAcuerdo acuerdo,
      DatosDeAjuste ajuste) {
    return new ResumenDeSolicitudServicio(
        solicitud.getIdSolicitudServicio(),
        solicitud.getIdServicioPublicado(),
        nombreServicio,
        solicitud.getIdCliente(),
        nombreCliente,
        idPrestador,
        nombrePublicoPrestador,
        solicitud.getIdMunicipio(),
        nombreMunicipio,
        solicitud.getEstadoActual(),
        solicitud.getFechaPreferida(),
        solicitud.getFechaCreacion(),
        tieneChat,
        oferta,
        acuerdo,
        ajuste);
  }
}
