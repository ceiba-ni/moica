package com.moica.prestador.entity;

/**
 * Quién ve los medios externos de un prestador. Es una sola preferencia para todo el perfil.
 *
 * <p>Repite el dominio de {@code ck_perfil_prestador_visibilidad_contactos}.
 */
public enum VisibilidadContactos {
  /** Solo el cliente que contrató, desde su solicitud. Es el valor con el que nace un perfil. */
  TRAS_CONTRATAR,
  /** Además, cualquiera que pueda ver el perfil público. */
  SIEMPRE
}
