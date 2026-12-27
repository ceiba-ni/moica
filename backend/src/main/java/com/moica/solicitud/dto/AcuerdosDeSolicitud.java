package com.moica.solicitud.dto;

import com.moica.solicitud.entity.EstadoSolicitud;
import java.time.OffsetDateTime;
import java.util.List;

/**
 * Todo lo acordado en una solicitud, para la constancia.
 *
 * <p>No lleva la dirección, los contactos ni el motivo de una cancelación: el documento sale de
 * Moica y quien lo recibe no tiene por qué verlos. Tampoco las propuestas que nadie aceptó.
 *
 * @param codigo el del acuerdo vigente, que es el último de {@code acuerdos}
 * @param fechaDelEstado cuándo pasó a {@code estadoActual}
 * @param idActorDelEstado quién la llevó a ese estado
 * @param acuerdos del primero al vigente; siempre hay al menos uno
 */
public record AcuerdosDeSolicitud(
    Long idSolicitudServicio,
    String codigo,
    EstadoSolicitud estadoActual,
    OffsetDateTime fechaDelEstado,
    Long idActorDelEstado,
    String nombreMunicipio,
    String nombreDepartamento,
    List<DatosDeAcuerdo> acuerdos) {

  public AcuerdosDeSolicitud {
    acuerdos = List.copyOf(acuerdos);
  }

  public DatosDeAcuerdo vigente() {
    return acuerdos.getLast();
  }
}
