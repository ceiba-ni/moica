package com.moica.solicitud.entity;

import java.security.SecureRandom;
import java.util.Locale;
import java.util.Optional;
import java.util.regex.Pattern;

/**
 * El código que identifica la constancia de un acuerdo, como {@code MOI-7K4Q-9XPD-2M3T}.
 *
 * <p>Es aleatorio y no consecutivo: quien tenga una constancia no puede deducir la de otra persona.
 * El alfabeto deja fuera 0, 1, I, L, O y U para poder copiarlo a mano desde el papel.
 */
public final class CodigoDeConstancia {

  private static final String PREFIJO = "MOI";
  private static final String ALFABETO = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
  private static final int GRUPOS = 3;
  private static final int CARACTERES_POR_GRUPO = 4;
  private static final int CARACTERES = GRUPOS * CARACTERES_POR_GRUPO;
  private static final Pattern ESCRITO =
      Pattern.compile("(?:" + PREFIJO + ")?([" + ALFABETO + "]{" + CARACTERES + "})");
  private static final SecureRandom ALEATORIO = new SecureRandom();

  private CodigoDeConstancia() {}

  static String nuevo() {
    StringBuilder caracteres = new StringBuilder();
    for (int i = 0; i < CARACTERES; i++) {
      caracteres.append(ALFABETO.charAt(ALEATORIO.nextInt(ALFABETO.length())));
    }
    return enGrupos(caracteres.toString());
  }

  /**
   * El código como se guarda, a partir de cómo lo escribió alguien que lo copió del papel: con o
   * sin guiones, espacios, mayúsculas y prefijo. Vacío si no puede ser un código.
   */
  public static Optional<String> leer(String escrito) {
    var encontrado = ESCRITO.matcher(escrito.toUpperCase(Locale.ROOT).replaceAll("[\\s-]", ""));
    return encontrado.matches() ? Optional.of(enGrupos(encontrado.group(1))) : Optional.empty();
  }

  private static String enGrupos(String caracteres) {
    StringBuilder codigo = new StringBuilder(PREFIJO);
    for (int grupo = 0; grupo < GRUPOS; grupo++) {
      int inicio = grupo * CARACTERES_POR_GRUPO;
      codigo.append('-').append(caracteres, inicio, inicio + CARACTERES_POR_GRUPO);
    }
    return codigo.toString();
  }
}
