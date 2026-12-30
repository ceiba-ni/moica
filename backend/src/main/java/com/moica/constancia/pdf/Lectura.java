package com.moica.constancia.pdf;

import com.moica.servicio.entity.UnidadPrecio;
import com.moica.solicitud.dto.AcuerdosDeSolicitud;
import com.moica.solicitud.dto.DatosDeAcuerdo;
import com.moica.solicitud.entity.EstadoSolicitud;
import java.math.BigDecimal;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.Objects;

/**
 * Cómo se dice cada dato en la constancia.
 *
 * <p>Los importes se escriben igual que en la web ({@code comun/precio.ts}) y las horas siempre en
 * la de Nicaragua, sin importar dónde corra el servidor.
 */
final class Lectura {

  static final String SIN_REGISTRO = "No quedó registrado en el acuerdo.";

  private static final Locale NICARAGUA = Locale.forLanguageTag("es-NI");
  private static final ZoneId MANAGUA = ZoneId.of("America/Managua");
  private static final DateTimeFormatter FECHA =
      DateTimeFormatter.ofPattern("d 'de' MMMM 'de' yyyy, h:mm a", NICARAGUA).withZone(MANAGUA);
  private static final DateTimeFormatter FECHA_BREVE =
      DateTimeFormatter.ofPattern("d MMM yyyy, h:mm a", NICARAGUA).withZone(MANAGUA);
  private static final DateTimeFormatter DIA =
      DateTimeFormatter.ofPattern("EEEE", NICARAGUA).withZone(MANAGUA);

  private Lectura() {}

  /** «16 de enero de 2027, 2:05 p. m.» */
  static String fecha(OffsetDateTime instante) {
    return FECHA.format(instante);
  }

  /** «16 ene 2027, 2:05 p. m.», como en la web. */
  static String fechaBreve(OffsetDateTime instante) {
    return FECHA_BREVE.format(instante);
  }

  /** «Sábado 16 de enero de 2027, 9:00 a. m.» */
  static String horario(OffsetDateTime instante) {
    String dia = DIA.format(instante);
    return dia.substring(0, 1).toUpperCase(NICARAGUA) + dia.substring(1) + " " + fecha(instante);
  }

  /** «C$900» o «C$1,250.50»: los centavos aparecen solo si existen. */
  static String dinero(BigDecimal importe) {
    boolean entero = importe.stripTrailingZeros().scale() <= 0;
    return "C$"
        + new DecimalFormat(
                entero ? "#,##0" : "#,##0.00", DecimalFormatSymbols.getInstance(Locale.US))
            .format(importe);
  }

  /** «por hora», «por persona». */
  static String unidad(DatosDeAcuerdo acuerdo) {
    return "por "
        + switch (acuerdo.unidadPrecio()) {
          case TRABAJO -> "trabajo";
          case HORA -> "hora";
          case DIA -> "día";
          case UNIDAD -> "unidad";
          case METRO_CUADRADO -> "m²";
          case OTRA -> acuerdo.unidadPersonalizada();
        };
  }

  static String precio(DatosDeAcuerdo acuerdo) {
    return dinero(acuerdo.importe()) + " " + unidad(acuerdo);
  }

  /** Lo que se paga en una palabra: el total o, si no hay cantidad, la tarifa. */
  static String monto(DatosDeAcuerdo acuerdo) {
    return acuerdo.total() == null ? precio(acuerdo) : dinero(acuerdo.total());
  }

  /** De dónde sale el importe que va en grande. */
  static String explicacionDelMonto(DatosDeAcuerdo acuerdo) {
    if (acuerdo.unidadPrecio() == UnidadPrecio.TRABAJO) {
      return unidad(acuerdo);
    }
    return acuerdo.total() == null
        ? unidad(acuerdo) + ". Es una tarifa: el total depende de la cantidad."
        : precio(acuerdo)
            + ", por una cantidad de "
            + acuerdo.cantidad().stripTrailingZeros().toPlainString();
  }

  static String precioCompleto(DatosDeAcuerdo acuerdo) {
    if (acuerdo.unidadPrecio() == UnidadPrecio.TRABAJO) {
      return precio(acuerdo);
    }
    return acuerdo.total() == null
        ? precio(acuerdo) + ". Es una tarifa: el total depende de la cantidad."
        : monto(acuerdo) + ": " + explicacionDelMonto(acuerdo);
  }

  /**
   * Cómo se cobra un acuerdo, o nulo si el enunciado ya lo dice.
   *
   * <p>Pasar de C$200 por hora, 4 horas, a C$100 por hora, 8 horas, deja el mismo total: sin esto
   * parecería un ajuste que no cambió nada.
   */
  static String comoSeCobra(DatosDeAcuerdo anterior, DatosDeAcuerdo acuerdo) {
    boolean siemprePorTrabajo =
        acuerdo.unidadPrecio() == UnidadPrecio.TRABAJO
            && (anterior == null || anterior.unidadPrecio() == UnidadPrecio.TRABAJO);
    if (acuerdo.total() == null || siemprePorTrabajo) {
      return null;
    }
    if (anterior != null && mismoPrecio(anterior, acuerdo)) {
      return "Sin cambios.";
    }
    return acuerdo.unidadPrecio() == UnidadPrecio.TRABAJO
        ? precio(acuerdo)
        : explicacionDelMonto(acuerdo);
  }

  private static boolean mismoPrecio(DatosDeAcuerdo anterior, DatosDeAcuerdo acuerdo) {
    return anterior.total() != null
        && mismaUnidad(anterior, acuerdo)
        && anterior.importe().compareTo(acuerdo.importe()) == 0
        && anterior.total().compareTo(acuerdo.total()) == 0;
  }

  /** «+C$150», «Mismo total», o que ya no se puede restar porque se cobra de otra manera. */
  static String diferencia(DatosDeAcuerdo anterior, DatosDeAcuerdo acuerdo) {
    if (anterior.total() != null && acuerdo.total() != null) {
      return conSigno(anterior.total(), acuerdo.total(), "Mismo total", "");
    }
    return seCobraIgual(anterior, acuerdo)
        ? conSigno(anterior.importe(), acuerdo.importe(), "Misma tarifa", " " + unidad(acuerdo))
        : "Otra forma de cobro";
  }

  private static boolean seCobraIgual(DatosDeAcuerdo anterior, DatosDeAcuerdo acuerdo) {
    return anterior.total() == null && acuerdo.total() == null && mismaUnidad(anterior, acuerdo);
  }

  private static boolean mismaUnidad(DatosDeAcuerdo anterior, DatosDeAcuerdo acuerdo) {
    return anterior.unidadPrecio() == acuerdo.unidadPrecio()
        && Objects.equals(anterior.unidadPersonalizada(), acuerdo.unidadPersonalizada());
  }

  private static String conSigno(
      BigDecimal antes, BigDecimal despues, String iguales, String unidad) {
    BigDecimal resta = despues.subtract(antes);
    return resta.signum() == 0
        ? iguales
        : (resta.signum() > 0 ? "+" : "−") + dinero(resta.abs()) + unidad;
  }

  /** «Acuerdo 2: ajuste de +C$150, total C$900». */
  static String enunciado(DatosDeAcuerdo anterior, DatosDeAcuerdo acuerdo) {
    if (anterior == null) {
      return "Acuerdo 1: con este se contrató por " + monto(acuerdo);
    }
    String diferencia = diferencia(anterior, acuerdo);
    boolean esAjuste = diferencia.startsWith("+") || diferencia.startsWith("−");
    return "Acuerdo "
        + acuerdo.numero()
        + ": "
        + (esAjuste ? "ajuste de " + diferencia : diferencia.toLowerCase(NICARAGUA))
        + (acuerdo.total() == null ? ", tarifa " : ", total ")
        + monto(acuerdo);
  }

  static String aceptado(DatosDeAcuerdo acuerdo) {
    return conPunto("El " + fecha(acuerdo.fechaAceptacion()))
        + " Lo propuso "
        + parte(acuerdo, acuerdo.idAutor())
        + " y lo aceptó "
        + parte(acuerdo, acuerdo.idAceptante())
        + ".";
  }

  static String estado(EstadoSolicitud estado) {
    return switch (estado) {
      case ACEPTADA -> "Aceptada";
      case COMPLETADA -> "Completada";
      case CANCELADA -> "Cancelada";
      case PENDIENTE, RECHAZADA -> throw new IllegalArgumentException("Sin contratar: " + estado);
    };
  }

  /** Quién llevó la solicitud a ese estado. El motivo de una cancelación no se imprime. */
  static String explicacionDelEstado(AcuerdosDeSolicitud datos) {
    String cuando = conPunto(fecha(datos.fechaDelEstado()));
    return switch (datos.estadoActual()) {
      case COMPLETADA -> "El prestador marcó el servicio como completado el " + cuando;
      case CANCELADA ->
          "La canceló " + parte(datos.vigente(), datos.idActorDelEstado()) + " el " + cuando;
      default -> "El servicio está contratado y todavía no se marcó como completado.";
    };
  }

  private static String parte(DatosDeAcuerdo acuerdo, Long idUsuario) {
    return idUsuario.equals(acuerdo.idCliente()) ? "el cliente" : "el prestador";
  }

  /** Cierra la frase sin duplicar el punto de «p. m.». */
  private static String conPunto(String frase) {
    return frase.endsWith(".") ? frase : frase + ".";
  }
}
