package com.moica.solicitud.controller;

import com.moica.auth.seguridad.UsuarioAutenticado;
import com.moica.solicitud.dto.AjusteAProponer;
import com.moica.solicitud.dto.DatosDeSolicitudServicio;
import com.moica.solicitud.dto.RevisionDeAjuste;
import com.moica.solicitud.service.AjusteDeAcuerdoService;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Cambios al acuerdo de una solicitud ya contratada.
 *
 * <p>Toda acción devuelve el detalle actualizado y dice qué propuesta tenía delante la persona.
 */
@RestController
@RequestMapping("/api/solicitudes/{idSolicitudServicio}/ajuste")
public class AjusteDeAcuerdoController {

  private final AjusteDeAcuerdoService ajustes;

  public AjusteDeAcuerdoController(AjusteDeAcuerdoService ajustes) {
    this.ajustes = ajustes;
  }

  @PostMapping
  public DatosDeSolicitudServicio proponer(
      @AuthenticationPrincipal UsuarioAutenticado sujeto,
      @PathVariable Long idSolicitudServicio,
      @Valid @RequestBody AjusteAProponer pedido) {
    return ajustes.proponer(sujeto, idSolicitudServicio, pedido);
  }

  @PostMapping("/aceptacion")
  public DatosDeSolicitudServicio aceptar(
      @AuthenticationPrincipal UsuarioAutenticado sujeto,
      @PathVariable Long idSolicitudServicio,
      @Valid @RequestBody RevisionDeAjuste pedido) {
    return ajustes.aceptar(sujeto, idSolicitudServicio, pedido.revision());
  }

  @PostMapping("/rechazo")
  public DatosDeSolicitudServicio rechazar(
      @AuthenticationPrincipal UsuarioAutenticado sujeto,
      @PathVariable Long idSolicitudServicio,
      @Valid @RequestBody RevisionDeAjuste pedido) {
    return ajustes.rechazar(sujeto, idSolicitudServicio, pedido.revision());
  }

  @PostMapping("/retiro")
  public DatosDeSolicitudServicio retirar(
      @AuthenticationPrincipal UsuarioAutenticado sujeto,
      @PathVariable Long idSolicitudServicio,
      @Valid @RequestBody RevisionDeAjuste pedido) {
    return ajustes.retirar(sujeto, idSolicitudServicio, pedido.revision());
  }
}
