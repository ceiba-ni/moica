package com.moica.guardado.dto;

import com.moica.prestador.dto.DatosPublicosDePrestador;
import com.moica.servicio.dto.ResumenPublicoDeServicio;
import java.util.List;

/**
 * Los guardados de la cuenta de la sesión, los más recientes primero.
 *
 * <p>Lo que dejó de ser visible conserva solo su identificador, para poder quitarlo: el objeto
 * público viaja nulo y no se entrega ningún dato suyo.
 */
public record ListaDeGuardados(
    List<ServicioGuardado> servicios, List<PrestadorGuardado> prestadores) {

  public ListaDeGuardados {
    servicios = List.copyOf(servicios);
    prestadores = List.copyOf(prestadores);
  }

  public record ServicioGuardado(Long idServicioPublicado, ResumenPublicoDeServicio servicio) {}

  public record PrestadorGuardado(Long idPrestador, DatosPublicosDePrestador prestador) {}
}
