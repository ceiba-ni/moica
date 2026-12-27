package com.moica.constancia.controller;

import com.moica.auth.seguridad.UsuarioAutenticado;
import com.moica.constancia.dto.ArchivoDeConstancia;
import com.moica.constancia.service.ConstanciaService;
import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

/** Descarga de la constancia de una solicitud. Solo para sus dos participantes. */
@RestController
public class ConstanciaController {

  private final ConstanciaService constancias;

  public ConstanciaController(ConstanciaService constancias) {
    this.constancias = constancias;
  }

  @GetMapping("/api/solicitudes/{idSolicitudServicio}/constancia")
  public ResponseEntity<Resource> descargar(
      @AuthenticationPrincipal UsuarioAutenticado sujeto, @PathVariable Long idSolicitudServicio) {
    ArchivoDeConstancia archivo = constancias.emitir(sujeto, idSolicitudServicio);
    return ResponseEntity.ok()
        .contentType(MediaType.APPLICATION_PDF)
        .header(
            HttpHeaders.CONTENT_DISPOSITION,
            ContentDisposition.attachment().filename(archivo.nombre()).build().toString())
        .body(archivo.contenido());
  }
}
