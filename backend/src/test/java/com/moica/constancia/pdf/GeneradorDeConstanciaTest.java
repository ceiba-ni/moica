package com.moica.constancia.pdf;

import static org.assertj.core.api.Assertions.assertThat;

import com.moica.constancia.LectorDePdf;
import com.moica.servicio.entity.Moneda;
import com.moica.servicio.entity.UnidadPrecio;
import com.moica.solicitud.dto.AcuerdosDeSolicitud;
import com.moica.solicitud.dto.DatosDeAcuerdo;
import com.moica.solicitud.entity.EstadoSolicitud;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URI;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.function.IntFunction;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

/** Lo que dice la constancia, leído del propio PDF. */
class GeneradorDeConstanciaTest {

  private static final String CODIGO = "MOI-7K4Q-9XPD-2M3T";
  private static final OffsetDateTime HORARIO = OffsetDateTime.parse("2027-01-16T15:00:00Z");
  private static final OffsetDateTime ACEPTADO = OffsetDateTime.parse("2027-01-12T22:20:00Z");
  private static final long CLIENTE = 7;
  private static final long PRESTADOR = 9;

  private final GeneradorDeConstancia generador = new GeneradorDeConstancia();

  @Test
  void diceElTotalVigenteYComoSeLlegoAEl() {
    String texto =
        texto(
            EstadoSolicitud.COMPLETADA,
            porTrabajo(1, "750.00", "Instalar el ventilador.", null),
            porTrabajo(2, "900.00", "Instalar el ventilador y cambiar el cable.", "Cable quemado"));

    assertThat(texto)
        .contains("Constancia de acuerdo de servicio")
        .contains("Total vigente C$900 por trabajo")
        .contains(
            "Completada El prestador marcó el servicio como completado el 16 de enero de 2027")
        .contains("Cliente Marina Solís")
        .contains("Prestador Taller Julio")
        .contains("Municipio Masaya, Masaya")
        .contains("Referencia Solicitud 1284, acuerdo 2")
        .contains("1, acuerdo inicial")
        .contains("2, ajuste (vigente)")
        .contains("Acuerdo 1: con este se contrató por C$750")
        .contains("Acuerdo 2: ajuste de +C$150, total C$900")
        .contains("Motivo Cable quemado")
        .contains("Horario Sin cambios.")
        .contains("No es factura, recibo ni comprobante de pago")
        .contains("Moica emitió esta constancia en la fecha indicada, no que la copia esté intacta")
        .contains("Otra descarga lleva otro código.")
        .contains(CODIGO)
        .contains("moica.example/verificar");
  }

  @Test
  void lasHorasSonLasDeNicaraguaAunqueElServidorTrabajeEnOtraZona() {
    assertThat(texto(EstadoSolicitud.ACEPTADA, porTrabajo(1, "750.00", "Alcance", null)))
        .contains("Horario Sábado 16 de enero de 2027, 9:00 a. m.")
        .contains(
            "El 12 de enero de 2027, 4:20 p. m. Lo propuso el prestador y lo aceptó el cliente.")
        .contains("Emitida el 16 de enero de 2027, 2:05 p. m. (hora de Nicaragua).");
  }

  @Test
  void unaCanceladaDiceQuienLaCanceloYNoLlamaVigenteAlUltimoAcuerdo() {
    String texto = texto(EstadoSolicitud.CANCELADA, porTrabajo(1, "750.00", "Alcance", null));

    assertThat(texto)
        .contains("Cancelada La canceló el prestador el 16 de enero de 2027, 1:30 p. m.")
        .contains("Último total acordado")
        .contains("Último acuerdo")
        .doesNotContain("igente");
  }

  @Test
  void unaTarifaNoSePresentaComoTotal() {
    String texto =
        texto(
            EstadoSolicitud.ACEPTADA,
            conPrecio(1, "180.00", UnidadPrecio.HORA, null, null),
            conPrecio(2, "200.00", UnidadPrecio.HORA, null, null),
            conPrecio(3, "200.00", UnidadPrecio.HORA, "4.00", "800.00"),
            conPrecio(4, "200.00", UnidadPrecio.HORA, "2.50", "500.00"));

    assertThat(texto)
        .contains("Acuerdo 1: con este se contrató por C$180 por hora")
        .contains("Acuerdo 2: ajuste de +C$20 por hora, tarifa C$200 por hora")
        .contains("Acuerdo 3: otra forma de cobro, total C$800")
        .contains("Acuerdo 4: ajuste de −C$300, total C$500")
        .contains("Total vigente C$500 C$200 por hora, por una cantidad de 2.5");
    assertThat(
            texto(EstadoSolicitud.ACEPTADA, conPrecio(1, "1250.50", UnidadPrecio.OTRA, null, null)))
        .contains("Tarifa vigente C$1,250.50 por persona. Es una tarifa")
        .doesNotContain("Total vigente");
  }

  @Test
  void conElMismoTotalDiceQueCambioEnElPrecio() {
    String texto =
        texto(
            EstadoSolicitud.ACEPTADA,
            conPrecio(1, "200.00", UnidadPrecio.HORA, "4.00", "800.00"),
            conPrecio(2, "100.00", UnidadPrecio.HORA, "8.00", "800.00"),
            conPrecio(3, "100.00", UnidadPrecio.HORA, "8.00", "800.00"),
            porTrabajo(4, "800.00", "Alcance", "Mejor por trabajo"));

    assertThat(texto)
        .contains("Precio C$200 por hora, por una cantidad de 4")
        .contains("Acuerdo 2: mismo total, total C$800 Motivo Motivo 2 Precio C$100 por hora,")
        .contains("Motivo Motivo 3 Precio Sin cambios.")
        .contains("Motivo Mejor por trabajo Precio C$800 por trabajo");
    assertThat(texto(EstadoSolicitud.ACEPTADA, porTrabajo(1, "750.00", "Alcance", null)))
        .as("por trabajo, el enunciado ya dice el precio")
        .containsOnlyOnce("Precio C$750 por trabajo");
  }

  @Test
  void loQueNoQuedoRegistradoSeDiceEnVezDeInventarlo() {
    String texto =
        texto(EstadoSolicitud.ACEPTADA, conNombres(porTrabajo(1, "750.00", "Alcance", null), null));

    assertThat(texto)
        .contains("Cliente No quedó registrado en el acuerdo.")
        .contains("Prestador No quedó registrado en el acuerdo.");
  }

  @Test
  void siUnaPersonaCambioDeNombreCadaAcuerdoConservaElSuyo() {
    DatosDeAcuerdo primero = conNombres(porTrabajo(1, "750.00", "Alcance", null), "Marina Ortega");
    DatosDeAcuerdo segundo = porTrabajo(2, "900.00", "Alcance", "Cable quemado");

    assertThat(texto(EstadoSolicitud.ACEPTADA, primero, segundo))
        .contains("Cliente Marina Solís Prestador Taller Julio")
        .contains("Nombres Cliente: Marina Ortega. Prestador: Taller Julio");
  }

  @Test
  void unSimboloQueNoSePuedeImprimirDejaUnaMarcaYUnaAclaracion() {
    String conEmoji =
        texto(
            EstadoSolicitud.ACEPTADA,
            porTrabajo(1, "750.00", "Pared 🧱🏽 y\ttecho \u202Eoculto", null));

    assertThat(conEmoji)
        .contains("Pared □ y techo oculto")
        .contains("Donde aparece □ había un símbolo");
    assertThat(texto(EstadoSolicitud.ACEPTADA, porTrabajo(1, "750.00", "30 m² − ¿ñandú?", null)))
        .contains("30 m² − ¿ñandú?")
        .doesNotContain("□");
  }

  @Test
  void enLaTablaDeCambiosTampocoSeOmiteEnSilencio() {
    String texto =
        texto(
            EstadoSolicitud.ACEPTADA,
            porUnidad(1, "180.00", "pared 🧱"),
            porUnidad(2, "200.00", "pared 🧱"));

    assertThat(texto)
        .contains("+C$20 por pared □ C$200 por pared □")
        .contains("Donde aparece □ había un símbolo");
  }

  @Test
  void enVariasPaginasNoSePierdeNadaYCadaUnaSeIdentifica() {
    List<DatosDeAcuerdo> acuerdos = new ArrayList<>();
    for (int numero = 1; numero <= 6; numero++) {
      String largo = "Una frase de un alcance muy largo. ".repeat(80);
      acuerdos.add(
          porTrabajo(numero, numero + "00.00", largo + "Fin " + numero + ".", motivo(numero)));
    }

    List<String> paginas =
        LectorDePdf.paginas(
            generar(EstadoSolicitud.ACEPTADA, acuerdos.toArray(DatosDeAcuerdo[]::new)));

    assertThat(paginas).hasSizeGreaterThan(3);
    for (int i = 0; i < paginas.size(); i++) {
      assertThat(paginas.get(i)).contains(CODIGO).contains("Página " + (i + 1) + " de");
    }
    // El encabezado escrito empieza en la segunda: la primera ya lleva el título.
    assertThat(paginas.getFirst().split("Constancia de acuerdo de servicio", -1)).hasSize(2);
    assertThat(paginas.subList(1, paginas.size()))
        .allMatch(pagina -> pagina.contains("Constancia de acuerdo de servicio"));
    assertThat(String.join(" ", paginas))
        .contains("Fin 1.", "Fin 2.", "Fin 3.", "Fin 4.", "Fin 5.", "Fin 6.", "Motivo 6");
    assertThat(paginas.getFirst())
        .contains("1, acuerdo inicial", "6, ajuste (vigente)")
        .doesNotContain("Una frase de un alcance muy largo.");
  }

  @Test
  void conElAlcanceYLosImportesMasLargosLaTablaSigueEnLaPortadaSinPartirNinguno() {
    List<String> paginas =
        LectorDePdf.paginas(generar(EstadoSolicitud.ACEPTADA, acuerdos(8, this::elMasLargo)));

    assertThat(paginas.getFirst())
        .contains("Cómo cambió el acuerdo")
        .contains("1, acuerdo inicial", "12 ene 2027, 4:20 p. m.", "8, ajuste (vigente)")
        .contains("+C$999,999,999,898,000,000", "−C$999,999,999,898,000,000")
        .satisfies(
            pagina -> assertThat(pagina.split("C\\$999,999,999,899,000,000", -1)).hasSize(6));
    assertThat(String.join(" ", paginas))
        .as("el alcance de cada acuerdo está completo, una sola vez")
        .contains(IntStream.rangeClosed(1, 8).mapToObj(n -> "Fin " + n + ".").toList())
        .satisfies(
            texto -> assertThat(texto.split("Fin 8\\.", -1)).hasSize(2),
            texto -> assertThat(texto).contains("en el detalle del acuerdo 8."));
  }

  @Test
  void siElAlcanceNoCambioRemiteAlAcuerdoQueLoTraeYNoAUnoQueDiceSinCambios() {
    String largo = "Una frase de un alcance muy largo. ".repeat(80);
    String texto =
        texto(
            EstadoSolicitud.ACEPTADA,
            porTrabajo(1, "750.00", "Otro alcance.", null),
            porTrabajo(2, "800.00", largo, "Motivo 2"),
            porTrabajo(3, "900.00", largo, "Motivo 3"));

    assertThat(texto).contains("Está completo en el detalle del acuerdo 2.");
  }

  @Test
  void conMuchosAcuerdosLaTablaEmpiezaEnLaPortadaYSigueConSusTitulos() {
    List<String> paginas =
        LectorDePdf.paginas(
            generar(
                EstadoSolicitud.ACEPTADA,
                acuerdos(25, n -> porTrabajo(n, (700 + n) + ".00", "Alcance", motivo(n)))));

    assertThat(paginas.getFirst())
        .contains("Cómo cambió el acuerdo", "Aceptado el", "1, acuerdo inicial")
        .doesNotContain("Qué está vigente");
    assertThat(paginas.get(1))
        .contains("Cómo cambió el acuerdo", "Aceptado el")
        .contains("25, ajuste (vigente)")
        .contains("Qué está vigente");
  }

  /** Importe, cantidad, alcance y motivo en el máximo que admite la aplicación. */
  private DatosDeAcuerdo elMasLargo(int numero) {
    BigDecimal importe = new BigDecimal(numero % 2 == 0 ? "9999999999.99" : "0.01");
    BigDecimal cantidad = new BigDecimal("99999999.99");
    String cierre = " Fin " + numero + ".";
    return acuerdo(
        numero,
        importe,
        UnidadPrecio.OTRA,
        cantidad,
        importe.multiply(cantidad).setScale(2, RoundingMode.HALF_UP),
        "Una frase larga. ".repeat(200).substring(0, 3000 - cierre.length()) + cierre,
        numero == 1 ? null : "Un motivo largo. ".repeat(30).substring(0, 500));
  }

  private static DatosDeAcuerdo[] acuerdos(int cuantos, IntFunction<DatosDeAcuerdo> cada) {
    return IntStream.rangeClosed(1, cuantos).mapToObj(cada).toArray(DatosDeAcuerdo[]::new);
  }

  @Test
  void unSoloAcuerdoMasAltoQueUnaHojaSigueEnLaSiguiente() {
    StringBuilder lista = new StringBuilder();
    for (int tarea = 1; tarea <= 120; tarea++) {
      lista.append("Tarea ").append(tarea).append(".\n");
    }

    String texto = texto(EstadoSolicitud.ACEPTADA, porTrabajo(1, "750.00", lista.toString(), null));

    for (int tarea = 1; tarea <= 120; tarea++) {
      assertThat(texto.split("Tarea " + tarea + "\\.", -1))
          .as("la tarea %d está en el detalle, y la portada remite a él", tarea)
          .hasSize(2);
    }
    assertThat(texto).contains("Está completo en el detalle del acuerdo 1.");
  }

  private String texto(EstadoSolicitud estado, DatosDeAcuerdo... acuerdos) {
    return LectorDePdf.texto(generar(estado, acuerdos));
  }

  private byte[] generar(EstadoSolicitud estado, DatosDeAcuerdo... acuerdos) {
    AcuerdosDeSolicitud datos =
        new AcuerdosDeSolicitud(
            1284L,
            estado,
            OffsetDateTime.parse("2027-01-16T19:30:00Z"),
            PRESTADOR,
            "Masaya",
            "Masaya",
            List.of(acuerdos));
    return generador.generar(
        new ConstanciaAEmitir(
            datos,
            CODIGO,
            OffsetDateTime.parse("2027-01-16T20:05:00Z"),
            URI.create("https://moica.example/verificar")));
  }

  private static String motivo(int numero) {
    return numero == 1 ? null : "Motivo " + numero;
  }

  private static DatosDeAcuerdo porTrabajo(
      int numero, String importe, String alcance, String motivo) {
    BigDecimal total = new BigDecimal(importe);
    return acuerdo(numero, total, UnidadPrecio.TRABAJO, null, total, alcance, motivo);
  }

  private static DatosDeAcuerdo conPrecio(
      int numero, String importe, UnidadPrecio unidad, String cantidad, String total) {
    return acuerdo(
        numero,
        new BigDecimal(importe),
        unidad,
        cantidad == null ? null : new BigDecimal(cantidad),
        total == null ? null : new BigDecimal(total),
        "Alcance",
        motivo(numero));
  }

  /** Una tarifa por una unidad que escribió la persona. */
  private static DatosDeAcuerdo porUnidad(int numero, String importe, String unidad) {
    BigDecimal tarifa = new BigDecimal(importe);
    return acuerdo(
        numero, tarifa, UnidadPrecio.OTRA, unidad, null, null, "Alcance", motivo(numero));
  }

  private static DatosDeAcuerdo acuerdo(
      int numero,
      BigDecimal importe,
      UnidadPrecio unidad,
      BigDecimal cantidad,
      BigDecimal total,
      String alcance,
      String motivo) {
    String propia = unidad == UnidadPrecio.OTRA ? "persona" : null;
    return acuerdo(numero, importe, unidad, propia, cantidad, total, alcance, motivo);
  }

  private static DatosDeAcuerdo acuerdo(
      int numero,
      BigDecimal importe,
      UnidadPrecio unidad,
      String unidadPersonalizada,
      BigDecimal cantidad,
      BigDecimal total,
      String alcance,
      String motivo) {
    return new DatosDeAcuerdo(
        (long) numero,
        numero,
        CLIENTE,
        "Marina Solís",
        PRESTADOR,
        "Taller Julio",
        PRESTADOR,
        CLIENTE,
        1,
        "Instalación de ventilador",
        importe,
        Moneda.NIO,
        unidad,
        unidadPersonalizada,
        cantidad,
        total,
        alcance,
        HORARIO,
        motivo,
        ACEPTADO,
        ACEPTADO);
  }

  /** El mismo acuerdo con otro nombre de cliente, o sin nombres si es nulo. */
  private static DatosDeAcuerdo conNombres(DatosDeAcuerdo acuerdo, String cliente) {
    return new DatosDeAcuerdo(
        acuerdo.idAcuerdoServicio(),
        acuerdo.numero(),
        acuerdo.idCliente(),
        cliente,
        acuerdo.idPrestador(),
        cliente == null ? null : acuerdo.nombrePrestador(),
        acuerdo.idAutor(),
        acuerdo.idAceptante(),
        acuerdo.revisionAceptada(),
        acuerdo.nombreServicio(),
        acuerdo.importe(),
        acuerdo.moneda(),
        acuerdo.unidadPrecio(),
        acuerdo.unidadPersonalizada(),
        acuerdo.cantidad(),
        acuerdo.total(),
        acuerdo.alcance(),
        acuerdo.fechaServicio(),
        acuerdo.motivo(),
        acuerdo.fechaPropuesta(),
        acuerdo.fechaAceptacion());
  }
}
