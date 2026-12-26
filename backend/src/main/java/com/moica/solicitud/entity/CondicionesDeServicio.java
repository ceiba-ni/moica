package com.moica.solicitud.entity;

import com.moica.servicio.entity.Moneda;
import com.moica.servicio.entity.UnidadPrecio;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.Normalizer;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.regex.Pattern;

/**
 * Lo que se propone y lo que se acuerda: precio, alcance y horario.
 *
 * <p>Oferta y acuerdo comparten esta forma para que aceptar sea copiar, sin traducir nada. Se
 * normaliza al construirse: dos condiciones son iguales si dicen lo mismo, aunque una llegue como
 * {@code 800} desde el navegador y la otra como {@code 800.00} desde PostgreSQL.
 */
@Embeddable
public record CondicionesDeServicio(
    @Column(name = "importe", nullable = false, precision = 12, scale = 2) BigDecimal importe,
    @Enumerated(EnumType.STRING) @Column(name = "moneda", nullable = false, length = 3)
        Moneda moneda,
    @Enumerated(EnumType.STRING) @Column(name = "unidad_precio", nullable = false, length = 30)
        UnidadPrecio unidad,
    @Column(name = "unidad_personalizada", length = 30) String unidadPersonalizada,
    @Column(name = "cantidad", precision = 10, scale = 2) BigDecimal cantidad,
    @Column(name = "alcance", nullable = false) String alcance,
    @Column(name = "fecha_servicio", nullable = false) OffsetDateTime fechaServicio) {

  /**
   * Lo que Unicode manda no dibujar: controles y formato, selectores de variación y rellenos.
   *
   * <p>Los no asignados quedan fuera salvo los reservados para esto: un emoji más nuevo que esta
   * versión de Java se ve.
   */
  private static final Pattern NO_SE_VE =
      Pattern.compile(
          "[\\p{Cc}\\p{Cf}\\x{34F}\\x{115F}\\x{1160}\\x{17B4}\\x{17B5}\\x{180B}-\\x{180F}\\x{2065}"
              + "\\x{3164}\\x{FE00}-\\x{FE0F}\\x{FFA0}\\x{FFF0}-\\x{FFF8}\\x{E0000}-\\x{E0FFF}"
              + "&&[^\\s\\x{85}]]");

  private static final Pattern ESPACIOS = Pattern.compile("[\\s\\p{Z}\\x{85}\\x{2800}]+");

  public CondicionesDeServicio {
    importe = importe == null ? null : importe.setScale(2, RoundingMode.UNNECESSARY);
    cantidad = cantidad == null ? null : cantidad.setScale(2, RoundingMode.UNNECESSARY);
    fechaServicio =
        fechaServicio == null
            ? null
            : fechaServicio.withOffsetSameInstant(ZoneOffset.UTC).truncatedTo(ChronoUnit.MINUTES);
  }

  /**
   * Si quien las lee no encontraría diferencia: un centavo o un minuto cuentan, un carácter que no
   * se ve o un espacio de más no.
   *
   * <p>Solo sirve para comparar. Lo que se guarda y se muestra es el texto tal como se escribió:
   * esos caracteres también unen emojis y palabras de otras escrituras.
   */
  public boolean dicenLoMismoQue(CondicionesDeServicio otras) {
    return comoSeLeen().equals(otras.comoSeLeen());
  }

  private CondicionesDeServicio comoSeLeen() {
    return new CondicionesDeServicio(
        importe,
        moneda,
        unidad,
        comoSeLee(unidadPersonalizada),
        cantidad,
        comoSeLee(alcance),
        fechaServicio);
  }

  /** Un texto sin lo que no se ve, con los espacios seguidos como uno solo. Nulo si es nulo. */
  public static String comoSeLee(String texto) {
    if (texto == null) {
      return null;
    }
    String visible = NO_SE_VE.matcher(texto).replaceAll("");
    return ESPACIOS
        .matcher(Normalizer.normalize(visible, Normalizer.Form.NFC))
        .replaceAll(" ")
        .strip();
  }

  /**
   * El total, o nulo si es una tarifa sin cantidad.
   *
   * <p>Una tarifa no promete un total: sin saber cuántas horas o metros son, no se calcula ninguno.
   */
  public BigDecimal total() {
    if (unidad == UnidadPrecio.TRABAJO) {
      return importe;
    }
    return cantidad == null ? null : importe.multiply(cantidad).setScale(2, RoundingMode.HALF_UP);
  }
}
