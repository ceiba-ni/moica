package com.moica.servicio.dto;

import static org.assertj.core.api.Assertions.assertThat;

import com.moica.servicio.entity.ModalidadPrecio;
import com.moica.servicio.entity.Moneda;
import com.moica.servicio.entity.PrecioDeServicio;
import com.moica.servicio.entity.UnidadPrecio;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

/** Qué cuenta como «el mismo precio» al comparar lo visto con lo publicado. */
class DatosDePrecioTest {

  private static final PrecioDeServicio FIJO =
      precio("800.00", ModalidadPrecio.FIJO, UnidadPrecio.TRABAJO, null, true);

  @Test
  void laEscalaDelImporteNoCambiaElPrecioPeroUnCentavoSi() {
    assertThat(visto(precio("800", ModalidadPrecio.FIJO, UnidadPrecio.TRABAJO, null, true)))
        .isTrue();
    assertThat(visto(precio("800.01", ModalidadPrecio.FIJO, UnidadPrecio.TRABAJO, null, true)))
        .isFalse();
  }

  @Test
  void laMismaCifraConOtraModalidadUnidadOPreferenciaEsOtroPrecio() {
    assertThat(visto(precio("800.00", ModalidadPrecio.DESDE, UnidadPrecio.TRABAJO, null, true)))
        .isFalse();
    assertThat(visto(precio("800.00", ModalidadPrecio.FIJO, UnidadPrecio.HORA, null, true)))
        .isFalse();
    assertThat(visto(precio("800.00", ModalidadPrecio.FIJO, UnidadPrecio.TRABAJO, null, false)))
        .isFalse();
    assertThat(visto(precio("800.00", ModalidadPrecio.FIJO, UnidadPrecio.OTRA, "por sala", true)))
        .isFalse();
  }

  @Test
  void unaReferenciaHeredadaYUnaTarifaNuevaNoSonElMismoPrecio() {
    PrecioDeServicio heredado =
        new PrecioDeServicio(new BigDecimal("800.00"), Moneda.NIO, null, null, null, null);

    assertThat(DatosDePrecio.de(heredado).describe(heredado)).isTrue();
    assertThat(visto(heredado)).isFalse();
  }

  @Test
  void aConvenirSoloCoincideConAConvenir() {
    PrecioDeServicio aConvenir = PrecioDeServicio.aConvenir();

    assertThat(DatosDePrecio.de(aConvenir).describe(aConvenir)).isTrue();
    assertThat(DatosDePrecio.de(aConvenir).describe(FIJO)).isFalse();
    assertThat(visto(aConvenir)).isFalse();
  }

  private static boolean visto(PrecioDeServicio publicado) {
    return DatosDePrecio.de(publicado).describe(FIJO);
  }

  private static PrecioDeServicio precio(
      String importe,
      ModalidadPrecio modalidad,
      UnidadPrecio unidad,
      String personalizada,
      boolean negociable) {
    return new PrecioDeServicio(
        new BigDecimal(importe), Moneda.NIO, modalidad, unidad, personalizada, negociable);
  }
}
