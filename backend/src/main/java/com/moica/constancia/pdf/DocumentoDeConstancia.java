package com.moica.constancia.pdf;

import static com.moica.constancia.pdf.Bloques.celda;
import static com.moica.constancia.pdf.Bloques.cuadro;
import static com.moica.constancia.pdf.Bloques.nodo;
import static com.moica.constancia.pdf.Bloques.parrafo;
import static com.moica.constancia.pdf.Bloques.tabla;
import static com.moica.constancia.pdf.Letra.GRIS;
import static com.moica.constancia.pdf.Letra.NARANJA;
import static com.moica.constancia.pdf.Letra.TINTA;

import com.moica.solicitud.dto.AcuerdosDeSolicitud;
import com.moica.solicitud.dto.DatosDeAcuerdo;
import com.moica.solicitud.entity.EstadoSolicitud;
import java.io.ByteArrayOutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.stream.Stream;
import org.openpdf.text.Document;
import org.openpdf.text.Element;
import org.openpdf.text.PageSize;
import org.openpdf.text.Paragraph;
import org.openpdf.text.Phrase;
import org.openpdf.text.pdf.PdfPCell;
import org.openpdf.text.pdf.PdfPTable;
import org.openpdf.text.pdf.PdfWriter;

/**
 * Una constancia mientras se dibuja.
 *
 * <p>La plantilla es la que se aprobó en ceiba-ni/moica#158. Entre el detalle de los acuerdos y la
 * aclaración final va, cuando exista, lo que cada persona declare sobre el cierre y el pago
 * (ceiba-ni/moica#146): hoy no se imprime nada, porque una sección vacía parecería un dato.
 */
final class DocumentoDeConstancia {

  static final String TITULO = "Constancia de acuerdo de servicio";
  static final float MARGEN = 54;
  static final float ANCHO = PageSize.LETTER.getWidth() - 2 * MARGEN;

  /** Donde arrancan juntos el logotipo y el QR, medido desde el borde de arriba. */
  static final float ARRANQUE = 68;

  private static final float MARGEN_DE_ARRIBA = 62;
  private static final float MARGEN_DE_ABAJO = 66;
  private static final float LADO_DEL_QR = 88;
  private static final float[] ETIQUETA_Y_DATO = {20, 80};

  private final Letra letra;
  private final Bloques bloques;
  private final ConstanciaAEmitir constancia;
  private final AcuerdosDeSolicitud datos;
  private final DatosDeAcuerdo vigente;
  private final boolean cancelada;

  /** Si algo de lo escrito no se pudo imprimir: entonces la constancia lo aclara al final. */
  private boolean faltanSimbolos;

  DocumentoDeConstancia(Letra letra, ConstanciaAEmitir constancia) {
    this.letra = letra;
    this.bloques = new Bloques(letra);
    this.constancia = constancia;
    this.datos = constancia.datos();
    this.vigente = datos.vigente();
    this.cancelada = datos.estadoActual() == EstadoSolicitud.CANCELADA;
  }

  byte[] escribir() {
    ByteArrayOutputStream bytes = new ByteArrayOutputStream();
    Document documento =
        new Document(PageSize.LETTER, MARGEN, MARGEN, MARGEN_DE_ARRIBA, MARGEN_DE_ABAJO);
    PdfWriter salida = PdfWriter.getInstance(documento, bytes);
    salida.setPageEvent(new MarcoDePagina(letra, TITULO, constancia.codigo(), emision()));
    salida.setViewerPreferences(PdfWriter.DisplayDocTitle);
    documento.addTitle(TITULO);
    documento.addAuthor("Moica");
    documento.addCreator("Moica");
    documento.setDocumentLanguage("es-NI");
    documento.open();
    primeraPagina().forEach(documento::add);
    documento.add(detalle());
    documento.add(aclaracion());
    documento.close();
    return bytes.toByteArray();
  }

  /**
   * El resumen y los cambios, que tienen que verse sin pasar de página (ceiba-ni/moica#158).
   *
   * <p>Si lo que incluye el acuerdo no deja lugar para la tabla, se lee completo en el detalle. Si
   * aun así no entra, la tabla va antes que lo vigente, y con muchos acuerdos sigue en la otra
   * hoja.
   */
  private List<PdfPTable> primeraPagina() {
    List<PdfPTable> comienzo = List.of(portada(), resumen(), quienes());
    float queda = PageSize.LETTER.getHeight() - MARGEN_DE_ARRIBA - MARGEN_DE_ABAJO - alto(comienzo);
    PdfPTable cambios = cambios();
    PdfPTable completas = condiciones(imprimible(vigente.alcance()));
    if (alto(List.of(completas, cambios)) <= queda) {
      return juntas(comienzo, completas, cambios);
    }
    PdfPTable abreviadas = condiciones(dondeEstaElAlcance());
    PdfPTable breves =
        alto(List.of(abreviadas)) < alto(List.of(completas)) ? abreviadas : completas;
    if (alto(List.of(breves, cambios)) <= queda) {
      return juntas(comienzo, breves, cambios);
    }
    breves.setKeepTogether(true);
    return juntas(comienzo, cambios, breves);
  }

  private static List<PdfPTable> juntas(List<PdfPTable> comienzo, PdfPTable... siguen) {
    return Stream.concat(comienzo.stream(), Stream.of(siguen)).toList();
  }

  private static float alto(List<PdfPTable> tablas) {
    float alto = 0;
    for (PdfPTable tabla : tablas) {
      tabla.setTotalWidth(ANCHO);
      alto += tabla.spacingBefore() + tabla.getTotalHeight() + tabla.spacingAfter();
    }
    return alto;
  }

  /** El detalle dice «Sin cambios.» en los ajustes que no lo tocaron: se nombra el que lo trae. */
  private String dondeEstaElAlcance() {
    int numero = vigente.numero();
    for (DatosDeAcuerdo acuerdo : datos.acuerdos().reversed()) {
      if (!acuerdo.alcance().equals(vigente.alcance())) {
        break;
      }
      numero = acuerdo.numero();
    }
    return "Está completo en el detalle del acuerdo " + numero + ".";
  }

  private String emision() {
    return "Emitida el " + Lectura.fecha(constancia.emitida()) + " (hora de Nicaragua)";
  }

  /** El título a la izquierda y la comprobación a la derecha. */
  private PdfPTable portada() {
    PdfPCell izquierda = celda();
    // El logotipo lo pone el marco de la página: aquí solo se le deja su lugar.
    izquierda.setPaddingTop(ARRANQUE - MARGEN_DE_ARRIBA + 62.5f);
    izquierda.setPaddingRight(6);
    izquierda.addElement(parrafo(TITULO, letra.negrita(19, TINTA), 24));
    Paragraph servicio = parrafo(imprimible(vigente.nombreServicio()), letra.normal(13, TINTA), 18);
    servicio.setSpacingBefore(5);
    izquierda.addElement(servicio);
    Paragraph emitida = parrafo(emision() + ".", letra.normal(9.5f, GRIS), 14);
    emitida.setSpacingBefore(5);
    izquierda.addElement(emitida);

    PdfPCell derecha = celda();
    derecha.setPaddingTop(ARRANQUE - MARGEN_DE_ARRIBA - 2);
    derecha.addElement(comprobacion());

    PdfPTable tabla = tabla(66, 34);
    tabla.setSpacingAfter(18);
    tabla.addCell(izquierda);
    tabla.addCell(derecha);
    return tabla;
  }

  private PdfPTable comprobacion() {
    PdfPCell qr = celda();
    qr.setFixedHeight(LADO_DEL_QR + 4);
    qr.setCellEvent(
        (celda, lugar, lienzos) ->
            CodigoQr.dibujar(
                lienzos[PdfPTable.TEXTCANVAS],
                constancia.enlaceDelCodigo(),
                lugar.getRight() - LADO_DEL_QR,
                lugar.getTop() - LADO_DEL_QR - 2,
                LADO_DEL_QR));

    PdfPCell codigo = celda();
    codigo.setHorizontalAlignment(Element.ALIGN_RIGHT);
    codigo.setPaddingTop(5);
    codigo.setPhrase(new Phrase(constancia.codigo(), letra.negrita(9.5f, TINTA)));

    PdfPCell direccion = celda();
    direccion.setHorizontalAlignment(Element.ALIGN_RIGHT);
    direccion.setPaddingTop(2);
    direccion.setLeading(11, 0);
    direccion.setPhrase(
        new Phrase(
            "Comprobá el código en\n" + constancia.direccionLegible(), letra.normal(8.5f, GRIS)));

    PdfPTable tabla = tabla(100);
    tabla.addCell(qr);
    tabla.addCell(codigo);
    tabla.addCell(direccion);
    return tabla;
  }

  /** Cuánto se paga y en qué quedó, en dos cuadros de borde fino. */
  private PdfPTable resumen() {
    PdfPTable tabla = tabla(40, 2.5f, 57.5f);
    tabla.setSpacingAfter(4);
    tabla.addCell(cuadroDelMonto());
    tabla.addCell(celda());
    tabla.addCell(cuadroDelEstado());
    return tabla;
  }

  private PdfPCell cuadroDelMonto() {
    boolean esTarifa = vigente.total() == null;
    String monto = Lectura.dinero(esTarifa ? vigente.importe() : vigente.total());
    float ancho = ANCHO * 0.4f - 2 * Bloques.RELLENO_DE_CUADRO - 1;
    String etiqueta = esTarifa ? "Tarifa vigente" : "Total vigente";
    if (cancelada) {
      etiqueta = esTarifa ? "Última tarifa acordada" : "Último total acordado";
    }
    PdfPCell cuadro = cuadro();
    cuadro.addElement(parrafo(etiqueta, letra.normal(9.5f, GRIS), 13));
    cuadro.addElement(
        parrafo(monto, letra.negrita(letra.negritaQueCabe(monto, 30, ancho), NARANJA), 34));
    cuadro.addElement(
        parrafo(imprimible(Lectura.explicacionDelMonto(vigente)), letra.normal(9.5f, TINTA), 14));
    return cuadro;
  }

  private PdfPCell cuadroDelEstado() {
    PdfPCell cuadro = cuadro();
    cuadro.addElement(parrafo("Estado al emitir esta constancia", letra.normal(9.5f, GRIS), 13));
    cuadro.addElement(parrafo(Lectura.estado(datos.estadoActual()), letra.negrita(17, TINTA), 22));
    cuadro.addElement(
        parrafo(Lectura.explicacionDelEstado(datos), letra.normal(9.5f, TINTA), 13.5f));
    return cuadro;
  }

  private PdfPTable quienes() {
    PdfPTable tabla = bloques.seccion("Quiénes acordaron", ETIQUETA_Y_DATO);
    tabla.setSplitLate(false);
    bloques.fila(tabla, "Cliente", nombre(vigente.nombreCliente()), 10.5f);
    bloques.fila(tabla, "Prestador", nombre(vigente.nombrePrestador()), 10.5f);
    bloques.fila(
        tabla, "Municipio", datos.nombreMunicipio() + ", " + datos.nombreDepartamento(), 10.5f);
    bloques.fila(
        tabla,
        "Referencia",
        "Solicitud " + datos.idSolicitudServicio() + ", acuerdo " + vigente.numero(),
        10.5f);
    return tabla;
  }

  private PdfPTable condiciones(String queIncluye) {
    PdfPTable tabla =
        bloques.seccion(cancelada ? "Último acuerdo" : "Qué está vigente", ETIQUETA_Y_DATO);
    tabla.setSplitLate(false);
    bloques.fila(tabla, "Precio", imprimible(Lectura.precioCompleto(vigente)), 10.5f);
    bloques.fila(tabla, "Horario", Lectura.horario(vigente.fechaServicio()), 10.5f);
    bloques.fila(tabla, "Qué incluye", queIncluye, 10.5f);
    bloques.fila(tabla, "Aceptado", Lectura.aceptado(vigente), 10.5f);
    return tabla;
  }

  private PdfPTable cambios() {
    List<TablaDeCambios.Fila> filas = new ArrayList<>();
    DatosDeAcuerdo anterior = null;
    for (DatosDeAcuerdo acuerdo : datos.acuerdos()) {
      filas.add(
          new TablaDeCambios.Fila(
              nombreDelAcuerdo(acuerdo),
              acuerdo.fechaAceptacion(),
              anterior == null ? "" : imprimible(Lectura.diferencia(anterior, acuerdo)),
              imprimible(Lectura.monto(acuerdo)),
              acuerdo == vigente));
      anterior = acuerdo;
    }
    boolean hayTotales = datos.acuerdos().stream().allMatch(acuerdo -> acuerdo.total() != null);
    return new TablaDeCambios(letra, bloques, filas).dibujar(hayTotales ? "Total" : "Monto");
  }

  private String nombreDelAcuerdo(DatosDeAcuerdo acuerdo) {
    if (acuerdo.numero() == 1) {
      return "1, acuerdo inicial";
    }
    String sufijo = cancelada ? " (último)" : " (vigente)";
    return acuerdo.numero() + ", ajuste" + (acuerdo == vigente ? sufijo : "");
  }

  /** Cada acuerdo completo, unidos por una línea de tiempo. */
  private PdfPTable detalle() {
    PdfPTable tabla = bloques.seccion("Detalle de cada acuerdo", 4.5f, 95.5f);
    tabla.setSplitLate(true);
    DatosDeAcuerdo anterior = null;
    for (DatosDeAcuerdo acuerdo : datos.acuerdos()) {
      tabla.addCell(nodo(acuerdo == vigente));
      PdfPCell contenido = celda();
      contenido.setPaddingLeft(4);
      contenido.setPaddingBottom(14);
      contenido.addElement(
          parrafo(imprimible(Lectura.enunciado(anterior, acuerdo)), letra.negrita(11, TINTA), 15));
      contenido.addElement(datosDelAcuerdo(anterior, acuerdo));
      tabla.addCell(contenido);
      anterior = acuerdo;
    }
    return tabla;
  }

  /** Lo que un ajuste no tocó se dice en dos palabras: así se ve qué cambió. */
  private PdfPTable datosDelAcuerdo(DatosDeAcuerdo anterior, DatosDeAcuerdo acuerdo) {
    PdfPTable tabla = tabla(17, 83);
    tabla.setSplitLate(false);
    tabla.setSpacingBefore(3);
    if (acuerdo.motivo() != null) {
      bloques.fila(tabla, "Motivo", imprimible(acuerdo.motivo()), 10);
    }
    if (!mismosNombres(acuerdo, vigente)) {
      bloques.fila(tabla, "Nombres", nombres(acuerdo), 10);
    }
    String precio = Lectura.comoSeCobra(anterior, acuerdo);
    if (precio != null) {
      bloques.fila(tabla, "Precio", imprimible(precio), 10);
    }
    boolean mismoHorario =
        anterior != null && anterior.fechaServicio().isEqual(acuerdo.fechaServicio());
    bloques.fila(
        tabla,
        "Horario",
        mismoHorario ? "Sin cambios." : Lectura.horario(acuerdo.fechaServicio()),
        10);
    boolean mismoAlcance = anterior != null && anterior.alcance().equals(acuerdo.alcance());
    bloques.fila(
        tabla, "Qué incluye", mismoAlcance ? "Sin cambios." : imprimible(acuerdo.alcance()), 10);
    bloques.fila(tabla, "Aceptado", Lectura.aceptado(acuerdo), 10);
    return tabla;
  }

  /** El título y sus párrafos van juntos: nunca queda el título solo al final de una hoja. */
  private PdfPTable aclaracion() {
    PdfPTable tabla = bloques.seccion("Sobre esta constancia", 100);
    tabla.setKeepTogether(true);
    PdfPCell texto = celda();
    for (String linea : aclaraciones()) {
      Paragraph parrafo = parrafo(linea, letra.normal(10.5f, TINTA), 15.5f);
      parrafo.setSpacingAfter(6);
      texto.addElement(parrafo);
    }
    tabla.addCell(texto);
    return tabla;
  }

  private List<String> aclaraciones() {
    String queEs =
        "Registra lo que las dos personas aceptaron en Moica. No es factura, recibo ni comprobante"
            + " de pago, y Moica no verifica el pago.";
    String queAcredita =
        "El código confirma que Moica emitió esta constancia en la fecha indicada, no que la copia"
            + " esté intacta: cualquiera de las dos personas puede compararla en su cuenta. Otra"
            + " descarga lleva otro código.";
    return faltanSimbolos
        ? List.of(
            queEs,
            queAcredita,
            "Donde aparece "
                + Letra.SIN_GLIFO
                + " había un símbolo que este documento no puede imprimir, como un emoji. El texto"
                + " completo está en Moica.")
        : List.of(queEs, queAcredita);
  }

  private String imprimible(String texto) {
    String visible = letra.imprimible(texto);
    faltanSimbolos |= visible.contains(Letra.SIN_GLIFO);
    return visible;
  }

  private String nombre(String registrado) {
    return registrado == null ? Lectura.SIN_REGISTRO : imprimible(registrado);
  }

  private String nombres(DatosDeAcuerdo acuerdo) {
    return acuerdo.nombreCliente() == null
        ? "No quedaron registrados en este acuerdo."
        : imprimible(
            "Cliente: " + acuerdo.nombreCliente() + ". Prestador: " + acuerdo.nombrePrestador());
  }

  private static boolean mismosNombres(DatosDeAcuerdo uno, DatosDeAcuerdo otro) {
    return Objects.equals(uno.nombreCliente(), otro.nombreCliente())
        && Objects.equals(uno.nombrePrestador(), otro.nombrePrestador());
  }
}
