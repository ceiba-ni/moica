package com.moica.solicitud.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

/**
 * Quiénes acuerdan y cómo se llamaban al hacerlo.
 *
 * <p>Los nombres se copian: cambiar el perfil después no altera lo acordado. Son nulos en los
 * acuerdos anteriores a {@code V47}, que no los guardaron.
 */
@Embeddable
public record PartesDelAcuerdo(
    @Column(name = "id_cliente", nullable = false) Long idCliente,
    @Column(name = "nombre_cliente", length = 120) String nombreCliente,
    @Column(name = "id_prestador", nullable = false) Long idPrestador,
    @Column(name = "nombre_prestador", length = 120) String nombrePrestador) {

  public boolean incluye(Long idUsuario) {
    return idUsuario.equals(idCliente) || idUsuario.equals(idPrestador);
  }
}
