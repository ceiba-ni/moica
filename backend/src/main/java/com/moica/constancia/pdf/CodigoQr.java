package com.moica.constancia.pdf;

import io.nayuki.qrcodegen.QrCode;
import java.awt.Color;
import org.openpdf.text.pdf.PdfContentByte;

/** El QR dibujado como trazos, para que salga nítido en cualquier impresora. */
final class CodigoQr {

  /** Lo que un módulo pisa al de arriba: sin esto queda una rendija blanca entre filas. */
  private static final float SOLAPE = 0.02f;

  private CodigoQr() {}

  static void dibujar(PdfContentByte lienzo, String texto, float x, float y, float lado) {
    QrCode codigo = QrCode.encodeText(texto, QrCode.Ecc.MEDIUM);
    float modulo = lado / codigo.size;
    lienzo.saveState();
    lienzo.setColorFill(Color.BLACK);
    for (int fila = 0; fila < codigo.size; fila++) {
      float base = y + lado - (fila + 1) * modulo;
      int inicio = 0;
      while (inicio < codigo.size) {
        int fin = inicio;
        // Los módulos seguidos van en un solo trazo: ni rendijas ni miles de figuras.
        while (fin < codigo.size && codigo.getModule(fin, fila)) {
          fin++;
        }
        if (fin > inicio) {
          lienzo.rectangle(x + inicio * modulo, base, (fin - inicio) * modulo, modulo + SOLAPE);
        }
        inicio = fin + 1;
      }
    }
    lienzo.fill();
    lienzo.restoreState();
  }
}
