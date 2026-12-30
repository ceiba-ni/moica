package com.moica.calificacion.entity;

import com.fasterxml.jackson.annotation.JsonCreator;

/**
 * Quién puede leer el comentario de una calificación, según lo eligió su autor.
 *
 * <p>Las estrellas no dependen de esto: aportan al promedio en los tres casos.
 */
public enum VisibilidadComentario {
  /** Lo leen su autor y, si un caso lo justifica, la administración. Es el valor por omisión. */
  PRIVADO,
  /** Lo lee cualquiera, sin nombre ni ningún dato del autor. */
  PUBLICO_ANONIMO,
  /** Lo lee cualquiera, junto al nombre del autor. */
  PUBLICO_CON_NOMBRE;

  /**
   * Lee el valor solo por su nombre exacto.
   *
   * <p>Sin esto Jackson aceptaría también la posición numérica, y un {@code 2} equivocado
   * publicaría un comentario con nombre.
   */
  @JsonCreator
  static VisibilidadComentario desde(String nombre) {
    return valueOf(nombre);
  }
}
