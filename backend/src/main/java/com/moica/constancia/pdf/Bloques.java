package com.moica.constancia.pdf;

import static com.moica.constancia.pdf.Letra.GRIS;
import static com.moica.constancia.pdf.Letra.LINEA;
import static com.moica.constancia.pdf.Letra.NARANJA;
import static com.moica.constancia.pdf.Letra.NARANJA_OSCURO;
import static com.moica.constancia.pdf.Letra.TINTA;

import java.awt.Color;
import org.openpdf.text.Element;
import org.openpdf.text.Font;
import org.openpdf.text.Paragraph;
import org.openpdf.text.Phrase;
import org.openpdf.text.Rectangle;
import org.openpdf.text.pdf.PdfContentByte;
import org.openpdf.text.pdf.PdfPCell;
import org.openpdf.text.pdf.PdfPTable;

/** Las piezas con las que se arma una página: secciones, filas, cuadros y casillas. */
final class Bloques {

  static final float RELLENO_DE_CUADRO = 14;

  /** Lo que una casilla alineada a la derecha deja libre a su izquierda. */
  static final float SANGRIA_A_LA_DERECHA = 8;

  private final Letra letra;

  Bloques(Letra letra) {
    this.letra = letra;
  }

  static PdfPTable tabla(float... anchos) {
    PdfPTable tabla = new PdfPTable(anchos);
    tabla.setWidthPercentage(100);
    return tabla;
  }

  /**
   * Una tabla con el título de la sección como encabezado.
   *
   * <p>Al ser encabezado se repite si la sección sigue en otra página, y nunca queda solo al final
   * de una hoja.
   */
  PdfPTable seccion(String titulo, float... anchos) {
    PdfPTable tabla = tabla(anchos);
    tabla.setSpacingBefore(15);
    PdfPCell nombre = celda();
    nombre.setColspan(anchos.length);
    nombre.setPhrase(new Phrase(titulo, letra.negrita(13, NARANJA_OSCURO)));
    nombre.setPaddingBottom(5);
    tabla.addCell(nombre);
    PdfPCell linea = celda();
    linea.setColspan(anchos.length);
    linea.setFixedHeight(8.5f);
    linea.setBorder(Rectangle.TOP);
    linea.setBorderColor(NARANJA);
    linea.setBorderWidth(1);
    tabla.addCell(linea);
    tabla.setHeaderRows(2);
    return tabla;
  }

  /** Una etiqueta gris y su dato. */
  void fila(PdfPTable tabla, String etiqueta, String dato, float tamano) {
    tabla.addCell(dato(new Phrase(etiqueta, letra.normal(tamano - 0.5f, GRIS)), tamano));
    tabla.addCell(dato(new Phrase(dato, letra.normal(tamano, TINTA)), tamano));
  }

  private static PdfPCell dato(Phrase frase, float tamano) {
    PdfPCell celda = celda();
    celda.setPhrase(frase);
    celda.setLeading(tamano * 1.38f, 0);
    celda.setPaddingTop(1);
    celda.setPaddingBottom(4);
    return celda;
  }

  PdfPCell titular(String texto, boolean aLaDerecha) {
    PdfPCell celda = subrayada(new Phrase(texto, letra.normal(9, GRIS)), aLaDerecha);
    celda.setPaddingTop(0);
    return celda;
  }

  PdfPCell casilla(String texto, boolean destacada, boolean aLaDerecha, float tamano) {
    Font fuente = destacada ? letra.negrita(tamano, TINTA) : letra.normal(tamano, TINTA);
    return subrayada(new Phrase(texto, fuente), aLaDerecha);
  }

  private static PdfPCell subrayada(Phrase frase, boolean aLaDerecha) {
    PdfPCell celda = celda();
    celda.setPhrase(frase);
    celda.setBorder(Rectangle.BOTTOM);
    celda.setBorderColor(LINEA);
    celda.setBorderWidth(0.6f);
    celda.setPaddingTop(5);
    celda.setPaddingBottom(6);
    if (aLaDerecha) {
      celda.setPaddingLeft(SANGRIA_A_LA_DERECHA);
      celda.setHorizontalAlignment(Element.ALIGN_RIGHT);
    }
    return celda;
  }

  static PdfPCell celda() {
    PdfPCell celda = new PdfPCell();
    celda.setBorder(Rectangle.NO_BORDER);
    celda.setPadding(0);
    return celda;
  }

  /** Un cuadro de borde fino con las esquinas redondeadas. */
  static PdfPCell cuadro() {
    PdfPCell cuadro = celda();
    cuadro.setPadding(RELLENO_DE_CUADRO);
    cuadro.setPaddingTop(11);
    cuadro.setPaddingBottom(15);
    cuadro.setCellEvent(
        (celda, lugar, lienzos) -> {
          PdfContentByte lienzo = lienzos[PdfPTable.BACKGROUNDCANVAS];
          lienzo.saveState();
          lienzo.setColorStroke(LINEA);
          lienzo.setLineWidth(0.8f);
          lienzo.roundRectangle(
              lugar.getLeft() + 0.5f,
              lugar.getBottom() + 0.5f,
              lugar.getWidth() - 1,
              lugar.getHeight() - 1,
              8);
          lienzo.stroke();
          lienzo.restoreState();
        });
    return cuadro;
  }

  /** El punto de un acuerdo en la línea de tiempo: relleno el último, que cierra la línea. */
  static PdfPCell nodo(boolean esElUltimo) {
    PdfPCell nodo = celda();
    nodo.setCellEvent(
        (celda, lugar, lienzos) -> {
          PdfContentByte lienzo = lienzos[PdfPTable.LINECANVAS];
          float x = lugar.getLeft() + 5;
          float y = lugar.getTop() - 9;
          lienzo.saveState();
          lienzo.setLineWidth(1.2f);
          if (!esElUltimo) {
            lienzo.setColorStroke(LINEA);
            lienzo.moveTo(x, y - 6);
            lienzo.lineTo(x, lugar.getBottom() - 3);
            lienzo.stroke();
          }
          lienzo.setColorFill(esElUltimo ? NARANJA : Color.WHITE);
          lienzo.setColorStroke(NARANJA);
          lienzo.circle(x, y, 4);
          lienzo.fillStroke();
          lienzo.restoreState();
        });
    return nodo;
  }

  static Paragraph parrafo(String texto, Font fuente, float interlinea) {
    Paragraph parrafo = new Paragraph(texto, fuente);
    parrafo.setLeading(interlinea);
    return parrafo;
  }
}
