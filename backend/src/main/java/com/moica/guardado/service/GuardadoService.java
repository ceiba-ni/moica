package com.moica.guardado.service;

import com.moica.comun.error.ErrorDeAplicacion;
import com.moica.guardado.dto.ListaDeGuardados;
import com.moica.guardado.dto.ListaDeGuardados.PrestadorGuardado;
import com.moica.guardado.dto.ListaDeGuardados.ServicioGuardado;
import com.moica.guardado.repository.GuardadoRepository;
import com.moica.servicio.service.DescubrimientoDeServiciosService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Guardados privados: servicios y prestadores, cada lista por separado.
 *
 * <p>La cuenta propietaria es siempre la de la sesión. Qué se puede ver lo decide el descubrimiento
 * público: guardar no da acceso a nada que ya no sea visible.
 */
@Service
public class GuardadoService {

  private final GuardadoRepository guardados;
  private final DescubrimientoDeServiciosService descubrimiento;

  public GuardadoService(
      GuardadoRepository guardados, DescubrimientoDeServiciosService descubrimiento) {
    this.guardados = guardados;
    this.descubrimiento = descubrimiento;
  }

  // El aislamiento es el que exige el descubrimiento para no mezclar dos momentos.
  // ponytail: una resolución por elemento; si las listas personales crecen, resolver en bloque.
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public ListaDeGuardados listar(Long idUsuario) {
    return new ListaDeGuardados(
        guardados.serviciosDe(idUsuario).stream()
            .map(id -> new ServicioGuardado(id, descubrimiento.resumenVisible(id).orElse(null)))
            .toList(),
        guardados.prestadoresDe(idUsuario).stream()
            .map(id -> new PrestadorGuardado(id, descubrimiento.prestadorVisible(id).orElse(null)))
            .toList());
  }

  @Transactional
  public void guardarServicio(Long idUsuario, Long idServicio) {
    if (descubrimiento.resumenVisible(idServicio).isEmpty()) {
      throw noEncontrado("Ese servicio no existe.");
    }
    guardados.guardarServicio(idUsuario, idServicio);
  }

  @Transactional
  public void guardarPrestador(Long idUsuario, Long idPrestador) {
    if (descubrimiento.prestadorVisible(idPrestador).isEmpty()) {
      throw noEncontrado("Ese prestador no existe.");
    }
    guardados.guardarPrestador(idUsuario, idPrestador);
  }

  @Transactional
  public void quitarServicio(Long idUsuario, Long idServicio) {
    guardados.quitarServicio(idUsuario, idServicio);
  }

  @Transactional
  public void quitarPrestador(Long idUsuario, Long idPrestador) {
    guardados.quitarPrestador(idUsuario, idPrestador);
  }

  private static ErrorDeAplicacion noEncontrado(String mensaje) {
    return new ErrorDeAplicacion(HttpStatus.NOT_FOUND, "RECURSO_NO_ENCONTRADO", mensaje);
  }
}
