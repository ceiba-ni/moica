package com.moica.constancia;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.ArrayList;
import java.util.List;
import org.openpdf.text.pdf.PdfReader;
import org.openpdf.text.pdf.parser.PdfTextExtractor;

/** El texto de un PDF como lo encontraría quien lo busca o lo copia, página por página. */
public final class LectorDePdf {

  private LectorDePdf() {}

  public static List<String> paginas(byte[] pdf) {
    try (PdfReader lector = new PdfReader(pdf)) {
      PdfTextExtractor extractor = new PdfTextExtractor(lector);
      List<String> paginas = new ArrayList<>();
      for (int pagina = 1; pagina <= lector.getNumberOfPages(); pagina++) {
        paginas.add(extractor.getTextFromPage(pagina).replaceAll("[\\s\\u00A0]+", " "));
      }
      return paginas;
    } catch (IOException fallo) {
      throw new UncheckedIOException(fallo);
    }
  }

  public static String texto(byte[] pdf) {
    return String.join(" ", paginas(pdf));
  }
}
