package com.moica.solicitud.entity;

import static org.assertj.core.api.Assertions.assertThat;

import com.moica.servicio.entity.Moneda;
import com.moica.servicio.entity.UnidadPrecio;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import org.junit.jupiter.api.Test;

class CondicionesDeServicioTest {

  @Test
  void sonIgualesSiDicenLoMismoAunqueLleguenEscritasDistinto() {
    assertThat(condiciones("800", UnidadPrecio.HORA, "2", "2099-01-20T09:00-06:00"))
        .isEqualTo(condiciones("800.00", UnidadPrecio.HORA, "2.00", "2099-01-20T15:00:30Z"));
  }

  @Test
  void unCentavoOUnMinutoDeDiferenciaSonOtrasCondiciones() {
    CondicionesDeServicio base =
        condiciones("800", UnidadPrecio.TRABAJO, null, "2099-01-20T09:00-06:00");

    assertThat(condiciones("800.01", UnidadPrecio.TRABAJO, null, "2099-01-20T09:00-06:00"))
        .isNotEqualTo(base);
    assertThat(condiciones("800", UnidadPrecio.TRABAJO, null, "2099-01-20T09:01-06:00"))
        .isNotEqualTo(base);
  }

  @Test
  void elTotalSoloExisteCuandoSePuedeSaber() {
    String cuando = "2099-01-20T09:00-06:00";

    assertThat(condiciones("750.50", UnidadPrecio.TRABAJO, null, cuando).total())
        .isEqualByComparingTo("750.50");
    assertThat(condiciones("33.33", UnidadPrecio.HORA, "2.5", cuando).total())
        .isEqualByComparingTo("83.33");
    assertThat(condiciones("350", UnidadPrecio.HORA, null, cuando).total()).isNull();
  }

  private static CondicionesDeServicio condiciones(
      String importe, UnidadPrecio unidad, String cantidad, String cuando) {
    return new CondicionesDeServicio(
        new BigDecimal(importe),
        Moneda.NIO,
        unidad,
        null,
        cantidad == null ? null : new BigDecimal(cantidad),
        "Alcance",
        OffsetDateTime.parse(cuando));
  }
}
