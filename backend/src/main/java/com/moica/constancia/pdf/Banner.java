package com.moica.constancia.pdf;

import java.awt.Color;
import org.openpdf.text.pdf.PdfContentByte;

/**
 * Las piezas del logotipo que se disuelven desde la esquina superior derecha de cada página.
 *
 * <p>Es una cuadrícula de dos filas. Los tres mapas dicen, celda por celda, el fondo verde, la
 * figura que va encima y su color. En el fondo y en las figuras, {@code 1} a {@code 4} es un cuarto
 * de círculo con centro abajo a la derecha, arriba a la derecha, abajo a la izquierda o arriba a la
 * izquierda; {@code c} es un punto, {@code d} una persona, {@code e} un cuadro y {@code f} dos
 * cúpulas.
 */
final class Banner {

  static final float ALTO = 40;

  private static final float LADO = 20;
  private static final String[] FONDO = {"....2.1######", "......2.#####"};
  private static final String[] FIGURA = {"..c....3.d.1e", ".....c..4.f3d"};
  private static final String[] COLOR = {"..n....o.n.vo", ".....o..v.oon"};

  private static final Color VERDE = new Color(0x0d7377);
  private static final Color[] PIEZAS = {
    new Color(0xee8027), new Color(0x64bfb5), new Color(0xecc258)
  };

  /** Lo que se aparta el control de una curva de Bézier para que parezca un arco de círculo. */
  private static final float ARCO = 0.5523f;

  /** Lo que una celda pisa a su vecina: sin esto quedan rendijas blancas al imprimir. */
  private static final float SOLAPE = 0.3f;

  private final PdfContentByte lienzo;
  private final float derecha;
  private final float arriba;

  private Banner(PdfContentByte lienzo, float derecha, float arriba) {
    this.lienzo = lienzo;
    this.derecha = derecha;
    this.arriba = arriba;
  }

  static void dibujar(PdfContentByte lienzo, float derecha, float arriba) {
    Banner banner = new Banner(lienzo, derecha, arriba);
    lienzo.saveState();
    lienzo.setColorFill(VERDE);
    banner.recorrer(FONDO, (tipo, fila, columna, x, y) -> banner.fondo(tipo, fila, columna, x, y));
    banner.recorrer(
        FIGURA, (tipo, fila, columna, x, y) -> banner.figura(tipo, fila, columna, x, y));
    lienzo.restoreState();
  }

  private void recorrer(String[] mapa, Trazo trazo) {
    for (int fila = 0; fila < mapa.length; fila++) {
      int columnas = mapa[fila].length();
      for (int columna = 0; columna < columnas; columna++) {
        char tipo = mapa[fila].charAt(columna);
        if (tipo != '.') {
          trazo.en(
              tipo,
              fila,
              columna,
              derecha - (columnas - columna) * LADO,
              arriba - (fila + 1) * LADO);
        }
      }
    }
  }

  private void fondo(char tipo, int fila, int columna, float x, float y) {
    if (tipo != '#') {
      cuarto(tipo, x, y);
      return;
    }
    boolean ultima = columna == FONDO[fila].length() - 1;
    lienzo.rectangle(x, y, LADO + (ultima ? 0 : SOLAPE), LADO + (fila > 0 ? SOLAPE : 0));
    lienzo.fill();
  }

  private void figura(char tipo, int fila, int columna, float x, float y) {
    int color = "nvo".indexOf(COLOR[fila].charAt(columna));
    Color segundo = PIEZAS[(color + 1) % PIEZAS.length];
    lienzo.setColorFill(PIEZAS[color]);
    switch (tipo) {
      case 'c' -> punto(x + LADO / 2, y + LADO / 2, LADO * 0.31f);
      case 'd' -> persona(x, y, segundo);
      case 'e' -> cuadro(x, y);
      case 'f' -> cupulas(x, y, segundo);
      default -> cuarto(tipo, x, y);
    }
  }

  private void cuarto(char tipo, float x, float y) {
    boolean aLaDerecha = tipo == '1' || tipo == '2';
    boolean arribaDelTodo = tipo == '2' || tipo == '4';
    float centroX = aLaDerecha ? x + LADO + SOLAPE : x - SOLAPE;
    float centroY = arribaDelTodo ? y + LADO + SOLAPE : y - SOLAPE;
    float ancho = aLaDerecha ? -LADO - SOLAPE : LADO + SOLAPE;
    float alto = arribaDelTodo ? -LADO - SOLAPE : LADO + SOLAPE;
    lienzo.moveTo(centroX, centroY);
    lienzo.lineTo(centroX + ancho, centroY);
    lienzo.curveTo(
        centroX + ancho,
        centroY + alto * ARCO,
        centroX + ancho * ARCO,
        centroY + alto,
        centroX,
        centroY + alto);
    lienzo.closePath();
    lienzo.fill();
  }

  private void punto(float x, float y, float radio) {
    lienzo.circle(x, y, radio);
    lienzo.fill();
  }

  private void cuadro(float x, float y) {
    lienzo.roundRectangle(x + 1.5f, y + 1.5f, LADO - 3, LADO - 3, LADO * 0.18f);
    lienzo.fill();
  }

  /** Los brazos y la cabeza de las figuras del logotipo. */
  private void persona(float x, float y, Color cabeza) {
    float mitad = LADO / 2;
    float control = ARCO * mitad;
    float interior = LADO * 0.26f;
    lienzo.moveTo(x, y + LADO);
    lienzo.lineTo(x, y + mitad);
    lienzo.curveTo(x, y + mitad - control, x + mitad - control, y, x + mitad, y);
    lienzo.curveTo(x + mitad + control, y, x + LADO, y + mitad - control, x + LADO, y + mitad);
    lienzo.lineTo(x + LADO, y + LADO);
    lienzo.lineTo(x + LADO - interior, y + LADO);
    lienzo.lineTo(x + LADO - interior, y + mitad);
    lienzo.curveTo(
        x + LADO - interior,
        y + LADO * 0.2f,
        x + interior,
        y + LADO * 0.2f,
        x + interior,
        y + mitad);
    lienzo.lineTo(x + interior, y + LADO);
    lienzo.closePath();
    lienzo.fill();
    lienzo.setColorFill(cabeza);
    punto(x + mitad, y + LADO * 0.76f, LADO * 0.16f);
  }

  private void cupulas(float x, float y, Color segundo) {
    cupula(x, y);
    lienzo.setColorFill(segundo);
    cupula(x, y + LADO / 2);
  }

  private void cupula(float x, float y) {
    lienzo.moveTo(x, y);
    lienzo.lineTo(x + LADO, y);
    lienzo.curveTo(x + LADO, y + ARCO * LADO, x, y + ARCO * LADO, x, y);
    lienzo.closePath();
    lienzo.fill();
  }

  @FunctionalInterface
  private interface Trazo {
    void en(char tipo, int fila, int columna, float x, float y);
  }
}
