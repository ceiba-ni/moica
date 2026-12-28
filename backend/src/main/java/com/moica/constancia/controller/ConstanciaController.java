package com.moica.constancia.controller;

import com.moica.auth.seguridad.UsuarioAutenticado;
import com.moica.constancia.dto.AcuerdoDeUnCodigo;
import com.moica.constancia.dto.ArchivoDeConstancia;
import com.moica.constancia.dto.CodigoReconocido;
import com.moica.constancia.service.ConstanciaService;
import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * La constancia de una solicitud y la comprobación de su código.
 *
 * <p>Comprobar un código es público; descargar la constancia o ver qué se acordó, solo para sus dos
 * participantes.
 */
@RestController
public class ConstanciaController {

  private final ConstanciaService constancias;

  public ConstanciaController(ConstanciaService constancias) {
    this.constancias = constancias;
  }

  /** Es {@code POST} y no {@code GET} porque deja registro: cada una es otra constancia. */
  @PostMapping("/api/solicitudes/{idSolicitudServicio}/constancias")
  public ResponseEntity<Resource> emitir(
      @AuthenticationPrincipal UsuarioAutenticado sujeto, @PathVariable Long idSolicitudServicio) {
    ArchivoDeConstancia archivo = constancias.emitir(sujeto, idSolicitudServicio);
    return ResponseEntity.status(HttpStatus.CREATED)
        .contentType(MediaType.APPLICATION_PDF)
        .header(
            HttpHeaders.CONTENT_DISPOSITION,
            ContentDisposition.attachment().filename(archivo.nombre()).build().toString())
        .body(archivo.contenido());
  }

  @GetMapping("/api/constancias/{codigo}")
  public CodigoReconocido comprobar(@PathVariable String codigo) {
    return constancias.comprobar(codigo);
  }

  @GetMapping("/api/constancias/{codigo}/acuerdo")
  public AcuerdoDeUnCodigo comparar(
      @AuthenticationPrincipal UsuarioAutenticado sujeto, @PathVariable String codigo) {
    return constancias.comparar(sujeto, codigo);
  }
}
