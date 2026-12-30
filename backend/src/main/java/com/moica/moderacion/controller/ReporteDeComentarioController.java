package com.moica.moderacion.controller;

import com.moica.auth.seguridad.CuentaEsperada;
import com.moica.auth.seguridad.UsuarioAutenticado;
import com.moica.moderacion.dto.AcuseDeReporteDeComentario;
import com.moica.moderacion.dto.ReporteAPresentar;
import com.moica.moderacion.service.CasoModeracionService;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** El reporte de un comentario publicado. Lo puede presentar cualquier cuenta con sesión plena. */
@RestController
public class ReporteDeComentarioController {

  private final CasoModeracionService casos;

  public ReporteDeComentarioController(CasoModeracionService casos) {
    this.casos = casos;
  }

  /** Abre el caso. Quién escribió el comentario lo sabe el servidor y no se lo dice a nadie. */
  @PostMapping("/api/comentarios/{referencia}/reporte")
  @ResponseStatus(HttpStatus.CREATED)
  public AcuseDeReporteDeComentario reportar(
      @AuthenticationPrincipal UsuarioAutenticado sujeto,
      @RequestHeader(CuentaEsperada.CABECERA) Long esperada,
      @PathVariable UUID referencia,
      @Valid @RequestBody ReporteAPresentar pedido) {
    CuentaEsperada.exigir(sujeto, esperada);
    return casos.reportarComentario(sujeto, referencia, pedido);
  }
}
