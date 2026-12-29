package com.moica.constancia.pdf;

import java.awt.Color;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.text.Normalizer;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.openpdf.text.Font;
import org.openpdf.text.pdf.BaseFont;

/** La tipografía del documento, incrustada para que se lea igual en cualquier equipo. */
final class Letra {

  static final Color TINTA = new Color(0x1a1a1a);
  static final Color GRIS = new Color(0x4b5563);
  static final Color LINEA = new Color(0xd1d5db);
  static final Color NARANJA = new Color(0xb45309);
  static final Color NARANJA_OSCURO = new Color(0x8f3d00);

  /** Ocupa el lugar de un símbolo que la letra no tiene, como un emoji. */
  static final String SIN_GLIFO = "□";

  private static final Pattern CARACTER = Pattern.compile("\\X");
  private static final Pattern INVISIBLES = Pattern.compile("[\\p{Cc}\\p{Cf}&&[^\\n]]");

  private final BaseFont normal = cargar("LiberationSans-Regular.ttf");
  private final BaseFont negrita = cargar("LiberationSans-Bold.ttf");

  Font normal(float tamano, Color color) {
    return new Font(normal, tamano, Font.NORMAL, color);
  }

  Font negrita(float tamano, Color color) {
    return new Font(negrita, tamano, Font.NORMAL, color);
  }

  float anchoNormal(String texto, float tamano) {
    return normal.getWidthPoint(texto, tamano);
  }

  float anchoEnNegrita(String texto, float tamano) {
    return negrita.getWidthPoint(texto, tamano);
  }

  /** El tamaño más grande, hasta el pedido, con el que el texto entra en una línea. */
  float negritaQueCabe(String texto, float tamano, float ancho) {
    return Math.min(tamano, tamano * ancho / anchoEnNegrita(texto, tamano));
  }

  /**
   * El texto que alguien escribió, como se puede imprimir.
   *
   * <p>OpenPDF omite en silencio lo que la letra no tiene, y un documento que calla parte de lo
   * acordado engaña: cada símbolo sin glifo deja una marca. Lo invisible, como los caracteres que
   * invierten el orden de lectura, se quita.
   */
  String imprimible(String texto) {
    String plano =
        Normalizer.normalize(texto, Normalizer.Form.NFC)
            .replace("\r\n", "\n")
            .replace('\r', '\n')
            .replace('\t', ' ');
    return CARACTER
        .matcher(plano)
        .replaceAll(
            caracter -> {
              String visible = INVISIBLES.matcher(caracter.group()).replaceAll("");
              return Matcher.quoteReplacement(seEscribe(visible) ? visible : SIN_GLIFO);
            });
  }

  private boolean seEscribe(String visible) {
    return visible.codePoints().allMatch(punto -> punto == '\n' || normal.charExists(punto));
  }

  private static BaseFont cargar(String archivo) {
    try {
      return BaseFont.createFont(
          archivo, BaseFont.IDENTITY_H, BaseFont.EMBEDDED, false, recurso(archivo), null);
    } catch (IOException fallo) {
      throw new UncheckedIOException("No se pudo leer la letra " + archivo, fallo);
    }
  }

  static byte[] recurso(String archivo) {
    try (InputStream entrada = Letra.class.getResourceAsStream("/constancia/" + archivo)) {
      if (entrada == null) {
        throw new IllegalStateException("Falta el recurso constancia/" + archivo);
      }
      return entrada.readAllBytes();
    } catch (IOException fallo) {
      throw new UncheckedIOException("No se pudo leer constancia/" + archivo, fallo);
    }
  }
}
