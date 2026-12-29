package com.moica.constancia.pdf;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.function.Function;
import org.openpdf.text.pdf.PdfPTable;

/**
 * Una fila por acuerdo, con lo que se pagaba en cada uno.
 *
 * <p>Un importe nunca se parte en dos líneas: leído a medias dice otra cantidad. Con los habituales
 * las columnas son las aprobadas en ceiba-ni/moica#158. Si alguno no entra, las otras dos ceden lo
 * que les sobra, después se abrevia la fecha y por último se achica la letra de los importes.
 */
final class TablaDeCambios {

  /** Lo que se lee en una fila. */
  record Fila(
      String acuerdo, OffsetDateTime aceptado, String diferencia, String monto, boolean rige) {}

  private static final float[] APROBADAS = {27, 37, 18, 18};
  private static final float TAMANO = 10;

  /** Lo que separa un texto de la columna de al lado, y una holgura para el redondeo. */
  private static final float AIRE = Bloques.SANGRIA_A_LA_DERECHA + 1;

  /** Lo más angosto que se lee bien cuando no hay un importe: «Otra forma» y abajo «de cobro». */
  private static final String SIN_IMPORTE = "Otra forma";

  private final Letra letra;
  private final Bloques bloques;
  private final List<Fila> filas;
  private final float diferencia;
  private final float monto;

  TablaDeCambios(Letra letra, Bloques bloques, List<Fila> filas) {
    this.letra = letra;
    this.bloques = bloques;
    this.filas = filas;
    this.diferencia = importe(Fila::diferencia);
    this.monto = importe(Fila::monto);
  }

  /** Si no entra en lo que queda de la hoja sigue en la otra, con sus títulos repetidos. */
  PdfPTable dibujar(String tituloDelMonto) {
    float aprobado = APROBADAS[2] / 100 * DocumentoDeConstancia.ANCHO - AIRE;
    if (Math.max(diferencia, monto) <= aprobado) {
      return tabla(tituloDelMonto, Lectura::fecha, TAMANO, APROBADAS);
    }
    float acuerdo = elMasAncho(Fila::acuerdo) + AIRE;
    float completa = elMasAncho(fila -> Lectura.fecha(fila.aceptado())) + AIRE;
    float breve = elMasAncho(fila -> Lectura.fechaBreve(fila.aceptado())) + AIRE;
    float necesario = diferencia + monto;
    float libre = DocumentoDeConstancia.ANCHO - acuerdo - 2 * AIRE;
    boolean entraCompleta = completa + necesario <= libre;
    float fecha = entraCompleta ? completa : breve;
    float queda = libre - fecha;
    float deLaDiferencia = queda * diferencia / necesario;
    return tabla(
        tituloDelMonto,
        entraCompleta ? Lectura::fecha : Lectura::fechaBreve,
        Math.min(TAMANO, TAMANO * queda / necesario),
        acuerdo,
        fecha,
        deLaDiferencia + AIRE,
        queda - deLaDiferencia + AIRE);
  }

  private PdfPTable tabla(
      String tituloDelMonto,
      Function<OffsetDateTime, String> fecha,
      float tamanoDelImporte,
      float... anchos) {
    PdfPTable tabla = bloques.seccion("Cómo cambió el acuerdo", anchos);
    tabla.addCell(bloques.titular("Acuerdo", false));
    tabla.addCell(bloques.titular("Aceptado el", false));
    tabla.addCell(bloques.titular("Diferencia", true));
    tabla.addCell(bloques.titular(tituloDelMonto, true));
    tabla.setHeaderRows(tabla.getHeaderRows() + 1);
    for (Fila fila : filas) {
      tabla.addCell(bloques.casilla(fila.acuerdo(), fila.rige(), false, TAMANO));
      tabla.addCell(bloques.casilla(fecha.apply(fila.aceptado()), fila.rige(), false, TAMANO));
      tabla.addCell(bloques.casilla(fila.diferencia(), fila.rige(), true, tamanoDelImporte));
      tabla.addCell(bloques.casilla(fila.monto(), fila.rige(), true, tamanoDelImporte));
    }
    return tabla;
  }

  /** El importe más ancho de una columna, sin su «por hora», que sí puede bajar de línea. */
  private float importe(Function<Fila, String> columna) {
    return Math.max(
        letra.anchoEnNegrita(SIN_IMPORTE, TAMANO),
        elMasAncho(fila -> columna.apply(fila).split(" ", 2)[0]));
  }

  private float elMasAncho(Function<Fila, String> texto) {
    return (float)
        filas.stream()
            .mapToDouble(fila -> letra.anchoEnNegrita(texto.apply(fila), TAMANO))
            .max()
            .orElse(0);
  }
}
