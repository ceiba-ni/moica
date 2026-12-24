package com.moica.solicitud.controller;

import com.moica.auth.seguridad.UsuarioAutenticado;
import com.moica.solicitud.dto.DatosDeSolicitudServicio;
import com.moica.solicitud.dto.OfertaAProponer;
import com.moica.solicitud.dto.RevisionDeOferta;
import com.moica.solicitud.entity.EstadoPeticionContacto;
import com.moica.solicitud.service.NegociacionDeSolicitudService;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Lo que ocurre entre enviar el caso y contratar.
 *
 * <p>Toda acción devuelve el detalle actualizado. Contratar es una sola ruta, {@code /aceptacion},
 * y exige decir qué revisión de la oferta se acepta.
 */
@RestController
@RequestMapping("/api/solicitudes/{idSolicitudServicio}")
public class NegociacionDeSolicitudController {

  private final NegociacionDeSolicitudService negociacion;

  public NegociacionDeSolicitudController(NegociacionDeSolicitudService negociacion) {
    this.negociacion = negociacion;
  }

  @PostMapping("/oferta")
  public DatosDeSolicitudServicio proponer(
      @AuthenticationPrincipal UsuarioAutenticado sujeto,
      @PathVariable Long idSolicitudServicio,
      @Valid @RequestBody OfertaAProponer pedido) {
    return negociacion.proponer(sujeto, idSolicitudServicio, pedido);
  }

  @PostMapping("/oferta/rechazo")
  public DatosDeSolicitudServicio rechazarOferta(
      @AuthenticationPrincipal UsuarioAutenticado sujeto,
      @PathVariable Long idSolicitudServicio,
      @Valid @RequestBody RevisionDeOferta pedido) {
    return negociacion.rechazarOferta(sujeto, idSolicitudServicio, pedido.revision());
  }

  @PostMapping("/aceptacion")
  public DatosDeSolicitudServicio aceptar(
      @AuthenticationPrincipal UsuarioAutenticado sujeto,
      @PathVariable Long idSolicitudServicio,
      @Valid @RequestBody RevisionDeOferta pedido) {
    return negociacion.aceptar(sujeto, idSolicitudServicio, pedido.revision());
  }

  @PostMapping("/contacto")
  public DatosDeSolicitudServicio pedirContacto(
      @AuthenticationPrincipal UsuarioAutenticado sujeto, @PathVariable Long idSolicitudServicio) {
    return negociacion.pedirContacto(sujeto, idSolicitudServicio);
  }

  @PostMapping("/contacto/{idPeticionContacto}/autorizacion")
  public DatosDeSolicitudServicio autorizarContacto(
      @AuthenticationPrincipal UsuarioAutenticado sujeto,
      @PathVariable Long idSolicitudServicio,
      @PathVariable Long idPeticionContacto) {
    return negociacion.responderContacto(
        sujeto, idSolicitudServicio, idPeticionContacto, EstadoPeticionContacto.AUTORIZADA);
  }

  @PostMapping("/contacto/{idPeticionContacto}/rechazo")
  public DatosDeSolicitudServicio rechazarContacto(
      @AuthenticationPrincipal UsuarioAutenticado sujeto,
      @PathVariable Long idSolicitudServicio,
      @PathVariable Long idPeticionContacto) {
    return negociacion.responderContacto(
        sujeto, idSolicitudServicio, idPeticionContacto, EstadoPeticionContacto.RECHAZADA);
  }
}
