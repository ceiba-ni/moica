package com.moica.calificacion.controller;

import com.moica.calificacion.dto.PaginaDeComentarios;
import com.moica.calificacion.service.ComentariosPublicosService;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Los comentarios publicados de un prestador. No exige sesión y no la mira si la hay. */
@RestController
public class ComentariosPublicosController {

  private final ComentariosPublicosService comentarios;

  public ComentariosPublicosController(ComentariosPublicosService comentarios) {
    this.comentarios = comentarios;
  }

  @GetMapping("/api/prestadores/{idPrestador}/comentarios")
  public PaginaDeComentarios publicados(
      @PathVariable Long idPrestador,
      @RequestParam(name = "pagina", defaultValue = "0") @Min(0) @Max(100_000) int pagina) {
    return comentarios.publicadosSobre(idPrestador, pagina);
  }
}
