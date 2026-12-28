package com.moica.constancia.pdf;

import com.moica.solicitud.dto.AcuerdosDeSolicitud;
import java.net.URI;
import java.time.OffsetDateTime;

/**
 * Lo que dice una constancia.
 *
 * @param codigo el de esta emisión
 * @param comprobacion la página pública donde se escribe un código, sin barra final
 */
public record ConstanciaAEmitir(
    AcuerdosDeSolicitud datos, String codigo, OffsetDateTime emitida, URI comprobacion) {

  /** Lo que lleva el QR. Solo el código: ni nombres, ni importes, ni el número de la solicitud. */
  String enlaceDelCodigo() {
    return comprobacion + "/" + codigo;
  }

  /** La misma dirección como se escribe a mano. */
  String direccionLegible() {
    return comprobacion.getAuthority() + comprobacion.getPath();
  }
}
