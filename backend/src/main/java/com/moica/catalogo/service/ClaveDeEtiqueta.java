package com.moica.catalogo.service;

import java.text.Normalizer;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Cómo se lee una etiqueta y cuándo dos grafías son la misma.
 *
 * <p>La clave ignora mayúsculas y tildes, pero conserva la ñ, los espacios y los signos: «C», «C++»
 * y «C#» son distintas, igual que «Arte sano» y «Artesano». Dos grafías con claves distintas solo
 * se unen si {@code equivalencia_etiqueta} lo dice.
 *
 * <p>La clave se guarda junto a cada etiqueta. Cambiar esta función exige una migración que
 * recalcule las guardadas.
 */
public final class ClaveDeEtiqueta {

  // Caracteres de formato y de control que no se ven, salvo los que separan palabras.
  private static final Pattern INVISIBLES = Pattern.compile("[\\p{C}&&[^\\s\\x{85}]]+");
  private static final Pattern ESPACIOS = Pattern.compile("[\\s\\p{Z}\\x{85}]+");
  private static final Pattern NUMERALES_INICIALES = Pattern.compile("^[# ]+");
  private static final Pattern MARCAS = Pattern.compile("\\p{M}+");
  private static final Pattern GUION_ENTRE_LETRAS = Pattern.compile("(?<=\\p{L})-(?=\\p{L})");

  private ClaveDeEtiqueta() {}

  /** Lo que la persona ve: sin # inicial, sin caracteres invisibles y con espacios simples. */
  public static String limpiar(String escrito) {
    String visible =
        INVISIBLES.matcher(Normalizer.normalize(escrito, Normalizer.Form.NFC)).replaceAll("");
    visible = ESPACIOS.matcher(visible).replaceAll(" ");
    return NUMERALES_INICIALES.matcher(visible).replaceFirst("").strip();
  }

  /** La clave de un texto ya limpio. Dos textos con la misma clave son la misma etiqueta. */
  public static String de(String visible) {
    String plano = Normalizer.normalize(visible, Normalizer.Form.NFKC).toLowerCase(Locale.ROOT);
    // La ñ es otra letra, no una n con adorno: se aparta antes de quitar las tildes.
    String sinTildes =
        MARCAS
            .matcher(Normalizer.normalize(plano, Normalizer.Form.NFD).replace("n\u0303", "\u00f1"))
            .replaceAll("")
            .replace('\u2019', '\'');
    String conEspacios = GUION_ENTRE_LETRAS.matcher(sinTildes).replaceAll(" ");
    return ESPACIOS.matcher(conEspacios).replaceAll(" ").strip();
  }
}
