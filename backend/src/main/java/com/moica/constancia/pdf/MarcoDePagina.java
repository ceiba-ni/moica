package com.moica.constancia.pdf;

import java.io.IOException;
import org.openpdf.text.Document;
import org.openpdf.text.Element;
import org.openpdf.text.Font;
import org.openpdf.text.Image;
import org.openpdf.text.Phrase;
import org.openpdf.text.Rectangle;
import org.openpdf.text.pdf.ColumnText;
import org.openpdf.text.pdf.PdfContentByte;
import org.openpdf.text.pdf.PdfPageEventHelper;
import org.openpdf.text.pdf.PdfTemplate;
import org.openpdf.text.pdf.PdfWriter;

/** Lo que se repite en cada página: el banner, el encabezado y el pie. */
final class MarcoDePagina extends PdfPageEventHelper {

  private static final float PIE = 39;
  private static final float TAMANO_DEL_PIE = 8;
  private static final float ANCHO_DEL_LOGO = 150;
  private static final float ALTO_DEL_LOGO = 48;
  private static final byte[] LOGO = Letra.recurso("moica-horizontal.png");

  private final Letra letra;
  private final String titulo;
  private final String codigo;
  private final String emision;

  /** El hueco del total de páginas, que solo se conoce al cerrar. */
  private PdfTemplate total;

  MarcoDePagina(Letra letra, String titulo, String codigo, String emision) {
    this.letra = letra;
    this.titulo = titulo;
    this.codigo = codigo;
    this.emision = emision;
  }

  @Override
  public void onOpenDocument(PdfWriter salida, Document documento) {
    total = salida.getDirectContent().createTemplate(30, 12);
  }

  @Override
  public void onEndPage(PdfWriter salida, Document documento) {
    Rectangle hoja = documento.getPageSize();
    PdfContentByte lienzo = salida.getDirectContent();
    boolean esLaPrimera = salida.getPageNumber() == 1;
    Banner.dibujar(salida.getDirectContentUnder(), hoja.getRight(), hoja.getTop());
    if (esLaPrimera) {
      ponerLogo(lienzo, hoja.getTop() - DocumentoDeConstancia.ARRANQUE);
    } else {
      escribir(
          lienzo,
          titulo,
          DocumentoDeConstancia.MARGEN,
          hoja.getTop() - 26,
          letra.negrita(9.5f, Letra.TINTA));
    }
    // En la primera página la fecha ya está debajo del título.
    ponerPie(
        lienzo, hoja, salida.getPageNumber(), esLaPrimera ? codigo : codigo + "  |  " + emision);
  }

  @Override
  public void onCloseDocument(PdfWriter salida, Document documento) {
    // Al cerrar, OpenPDF ya apunta a la página siguiente.
    String paginas = String.valueOf(salida.getPageNumber() - 1);
    escribir(total, paginas, 0, 0, letra.normal(TAMANO_DEL_PIE, Letra.GRIS));
  }

  private void ponerPie(PdfContentByte lienzo, Rectangle hoja, int pagina, String referencia) {
    float derecha = hoja.getRight() - DocumentoDeConstancia.MARGEN;
    lienzo.saveState();
    lienzo.setColorStroke(Letra.LINEA);
    lienzo.setLineWidth(0.6f);
    lienzo.moveTo(DocumentoDeConstancia.MARGEN, PIE + 13);
    lienzo.lineTo(derecha, PIE + 13);
    lienzo.stroke();
    lienzo.restoreState();

    Font gris = letra.normal(TAMANO_DEL_PIE, Letra.GRIS);
    escribir(lienzo, referencia, DocumentoDeConstancia.MARGEN, PIE, gris);
    String numero = "Página " + pagina + " de ";
    // Lugar para una cifra. Con más, el total se asoma unos puntos al margen y se lee igual.
    float hueco = letra.anchoNormal("0", TAMANO_DEL_PIE);
    escribir(
        lienzo, numero, derecha - hueco - letra.anchoNormal(numero, TAMANO_DEL_PIE), PIE, gris);
    lienzo.addTemplate(total, derecha - hueco, PIE);
  }

  private static void ponerLogo(PdfContentByte lienzo, float arriba) {
    try {
      Image logo = Image.getInstance(LOGO);
      logo.scaleToFit(ANCHO_DEL_LOGO, ALTO_DEL_LOGO);
      logo.setAbsolutePosition(DocumentoDeConstancia.MARGEN, arriba - logo.getScaledHeight());
      lienzo.addImage(logo);
    } catch (IOException fallo) {
      throw new IllegalStateException("El logotipo de la constancia no se puede leer", fallo);
    }
  }

  private static void escribir(PdfContentByte lienzo, String texto, float x, float y, Font fuente) {
    ColumnText.showTextAligned(lienzo, Element.ALIGN_LEFT, new Phrase(texto, fuente), x, y, 0);
  }
}
