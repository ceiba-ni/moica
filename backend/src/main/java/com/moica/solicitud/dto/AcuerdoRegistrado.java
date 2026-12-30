package com.moica.solicitud.dto;

/**
 * Un acuerdo buscado por su identificador, sin decidir todavía quién puede verlo.
 *
 * @param hayUnoPosterior si en esa solicitud se aceptó otro después
 */
public record AcuerdoRegistrado(
    Long idSolicitudServicio, DatosDeAcuerdo acuerdo, boolean hayUnoPosterior) {

  public boolean incluyeA(Long idUsuario) {
    return acuerdo.idCliente().equals(idUsuario) || acuerdo.idPrestador().equals(idUsuario);
  }
}
