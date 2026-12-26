package com.moica.solicitud.entity;

import static org.assertj.core.api.Assertions.assertThat;

import com.moica.servicio.entity.Moneda;
import com.moica.servicio.entity.UnidadPrecio;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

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

  @ParameterizedTest
  @ValueSource(
      strings = {
        "Visita\u200B", // espacio de ancho cero
        "\uFEFFVisita",
        "Vi\u00ADsita", // guion opcional
        "Vis\u034Fita",
        "Visita\uFE0F", // selector de variación
        "Visita\u3164", // relleno que se dibuja vacío
        "Visita\uDB40\uDC41", // etiqueta fuera del plano básico
        " Visita \u2800\n"
      })
  void loQueNoSeVeNoCambiaLasCondiciones(String alcance) {
    assertThat(conAlcance(alcance).dicenLoMismoQue(conAlcance("Visita"))).isTrue();
    // Solo se compara así: el texto queda como se escribió.
    assertThat(conAlcance(alcance).alcance()).isEqualTo(alcance);
  }

  @ParameterizedTest
  @ValueSource(strings = {"Visita.", "visita", "Visitá", "Visi ta", "Visita \uD83D\uDD27"})
  void loQueSeVeSiLasCambia(String alcance) {
    assertThat(conAlcance(alcance).dicenLoMismoQue(conAlcance("Visita"))).isFalse();
  }

  @Test
  void unCentavoUnMinutoOLaUnidadPropiaTambienCambianLoQueDicen() {
    CondicionesDeServicio base = condiciones("800", UnidadPrecio.HORA, null, "2099-01-20T09:00Z");

    assertThat(base.dicenLoMismoQue(base)).isTrue();
    assertThat(
            base.dicenLoMismoQue(
                condiciones("800.01", UnidadPrecio.HORA, null, "2099-01-20T09:00Z")))
        .isFalse();
    assertThat(
            base.dicenLoMismoQue(condiciones("800", UnidadPrecio.HORA, null, "2099-01-20T09:01Z")))
        .isFalse();
    assertThat(porUnidad("persona\u2800").dicenLoMismoQue(porUnidad("persona"))).isTrue();
    assertThat(porUnidad("persona").dicenLoMismoQue(porUnidad("pared"))).isFalse();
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

  private static CondicionesDeServicio conAlcance(String alcance) {
    return con(null, alcance);
  }

  private static CondicionesDeServicio porUnidad(String unidad) {
    return con(unidad, "Alcance");
  }

  private static CondicionesDeServicio con(String unidad, String alcance) {
    return new CondicionesDeServicio(
        BigDecimal.TEN,
        Moneda.NIO,
        unidad == null ? UnidadPrecio.TRABAJO : UnidadPrecio.OTRA,
        unidad,
        null,
        alcance,
        OffsetDateTime.parse("2099-01-20T09:00Z"));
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
