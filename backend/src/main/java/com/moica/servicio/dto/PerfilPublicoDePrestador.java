package com.moica.servicio.dto;

import com.moica.calificacion.dto.ReputacionPorRol;
import com.moica.portafolio.dto.DatosDeTrabajo;
import com.moica.prestador.dto.ContactoRevelado;
import com.moica.prestador.dto.DatosPublicosDePrestador;
import com.moica.prestador.entity.EstadoDisponibilidad;
import java.util.List;

/**
 * Perfil público de un prestador verificado: presentación, portafolio y servicios activos.
 *
 * <p>{@code contactos} es nulo si el prestador los reserva para quien contrate, y una lista —quizá
 * vacía— si eligió mostrarlos siempre. Es la única superficie pública que los lleva: ni las
 * tarjetas ni el detalle de un servicio ni los guardados los incluyen.
 *
 * <p>{@code admiteContratacion} es verdadero solo si está disponible.
 *
 * <p>{@code reputacionPrestador} es el mismo agregado que llevan sus tarjetas: la reputación es de
 * la persona, no de cada servicio.
 *
 * <p>{@code trabajosCompletados} cuenta las solicitudes completadas como prestador. No depende de
 * los servicios visibles, del portafolio ni de las calificaciones.
 */
public record PerfilPublicoDePrestador(
    DatosPublicosDePrestador prestador,
    List<DatosDeTrabajo> portafolio,
    List<ResumenPublicoDeServicio> servicios,
    boolean admiteContratacion,
    ReputacionPorRol reputacionPrestador,
    long trabajosCompletados,
    List<ContactoRevelado> contactos) {

  public PerfilPublicoDePrestador {
    portafolio = List.copyOf(portafolio);
    servicios = List.copyOf(servicios);
    contactos = contactos == null ? null : List.copyOf(contactos);
  }

  /** Sin contactos: publicarlos se decide aparte, con {@link #conContactos}. */
  public static PerfilPublicoDePrestador de(
      DatosPublicosDePrestador prestador,
      List<DatosDeTrabajo> portafolio,
      List<ResumenPublicoDeServicio> servicios,
      ReputacionPorRol reputacionPrestador,
      long trabajosCompletados) {
    return new PerfilPublicoDePrestador(
        prestador,
        portafolio,
        servicios,
        prestador.disponibilidad() == EstadoDisponibilidad.DISPONIBLE,
        reputacionPrestador,
        trabajosCompletados,
        null);
  }

  public PerfilPublicoDePrestador conContactos(List<ContactoRevelado> publicados) {
    return new PerfilPublicoDePrestador(
        prestador,
        portafolio,
        servicios,
        admiteContratacion,
        reputacionPrestador,
        trabajosCompletados,
        publicados);
  }
}
