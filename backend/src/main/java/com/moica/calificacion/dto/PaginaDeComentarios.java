package com.moica.calificacion.dto;

import java.util.List;

/** Una página de comentarios publicados, sin decir cuántos hay en total. */
public record PaginaDeComentarios(List<ComentarioPublico> comentarios, boolean hayMas) {

  public PaginaDeComentarios {
    comentarios = List.copyOf(comentarios);
  }
}
