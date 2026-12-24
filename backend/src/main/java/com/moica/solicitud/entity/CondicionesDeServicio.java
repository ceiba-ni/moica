package com.moica.solicitud.entity;

import com.moica.servicio.entity.Moneda;
import com.moica.servicio.entity.UnidadPrecio;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;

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

  public CondicionesDeServicio {
    importe = importe == null ? null : importe.setScale(2, RoundingMode.UNNECESSARY);
    cantidad = cantidad == null ? null : cantidad.setScale(2, RoundingMode.UNNECESSARY);
    fechaServicio =
        fechaServicio == null
            ? null
            : fechaServicio.withOffsetSameInstant(ZoneOffset.UTC).truncatedTo(ChronoUnit.MINUTES);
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
