package com.moica.solicitud.entity;

import java.security.SecureRandom;

/**
 * El código que identifica la constancia de un acuerdo, como {@code MOI-7K4Q-9XPD-2M3T}.
 *
 * <p>Es aleatorio y no consecutivo: quien tenga una constancia no puede deducir la de otra persona.
 * El alfabeto deja fuera 0, 1, I, L, O y U para poder copiarlo a mano desde el papel.
 */
final class CodigoDeConstancia {

  private static final String ALFABETO = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
  private static final int GRUPOS = 3;
  private static final int CARACTERES_POR_GRUPO = 4;
  private static final SecureRandom ALEATORIO = new SecureRandom();

  private CodigoDeConstancia() {}

  static String nuevo() {
    StringBuilder codigo = new StringBuilder("MOI");
    for (int grupo = 0; grupo < GRUPOS; grupo++) {
      codigo.append('-');
      for (int i = 0; i < CARACTERES_POR_GRUPO; i++) {
        codigo.append(ALFABETO.charAt(ALEATORIO.nextInt(ALFABETO.length())));
      }
    }
    return codigo.toString();
  }
}
