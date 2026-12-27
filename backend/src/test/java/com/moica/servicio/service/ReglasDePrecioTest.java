package com.moica.servicio.service;

import static com.moica.servicio.entity.ModalidadPrecio.A_CONVENIR;
import static com.moica.servicio.entity.ModalidadPrecio.DESDE;
import static com.moica.servicio.entity.ModalidadPrecio.FIJO;
import static com.moica.servicio.entity.ModalidadPrecio.REFERENCIA;
import static com.moica.servicio.entity.UnidadPrecio.HORA;
import static com.moica.servicio.entity.UnidadPrecio.OTRA;
import static com.moica.servicio.entity.UnidadPrecio.TRABAJO;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;

import com.moica.comun.error.ErrorDeAplicacion;
import com.moica.servicio.dto.SolicitudDeServicio;
import com.moica.servicio.entity.ModalidadPrecio;
import com.moica.servicio.entity.Moneda;
import com.moica.servicio.entity.PrecioDeServicio;
import com.moica.servicio.entity.UnidadPrecio;
import java.math.BigDecimal;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;

class ReglasDePrecioTest {

  static Stream<Arguments> contradicciones() {
    return Stream.of(
        Arguments.of(solicitud(null, FIJO, TRABAJO, null, null), "precioReferencia"),
        Arguments.of(solicitud("500", DESDE, null, null, null), "unidadPrecio"),
        Arguments.of(solicitud("500", FIJO, OTRA, " ", null), "unidadPersonalizada"),
        Arguments.of(solicitud("500", FIJO, HORA, "persona", null), "unidadPersonalizada"),
        Arguments.of(solicitud("500", FIJO, OTRA, "trabajo", null), "unidadPersonalizada"),
        Arguments.of(solicitud("500", DESDE, OTRA, "Por  HORA", null), "unidadPersonalizada"),
        Arguments.of(solicitud("500", A_CONVENIR, null, null, null), "precioReferencia"),
        Arguments.of(solicitud(null, A_CONVENIR, TRABAJO, null, null), "unidadPrecio"),
        Arguments.of(solicitud(null, A_CONVENIR, null, "persona", null), "unidadPersonalizada"),
        Arguments.of(solicitud(null, A_CONVENIR, null, null, false), "precioNegociable"),
        Arguments.of(solicitud("500", null, null, null, null), "modalidadPrecio"),
        Arguments.of(solicitud(null, null, HORA, null, null), "modalidadPrecio"),
        Arguments.of(solicitud("500", null, null, null, true), "modalidadPrecio"),
        Arguments.of(solicitud("500", REFERENCIA, null, null, null), "modalidadPrecio"),
        Arguments.of(solicitud(null, REFERENCIA, null, null, null), "modalidadPrecio"));
  }

  @ParameterizedTest
  @MethodSource("contradicciones")
  void rechazaCadaContradiccionEnSuCampo(SolicitudDeServicio solicitud, String campo) {
    ErrorDeAplicacion error =
        catchThrowableOfType(
            ErrorDeAplicacion.class, () -> ReglasDePrecio.resolver(solicitud, null));

    assertThat(error.getCodigo()).isEqualTo("VALIDACION");
    assertThat(error.getCampo()).isEqualTo(campo);
  }

  /** Los mismos nombres que comprueba la web en {@code comun/precio.test.ts}. */
  @ParameterizedTest
  @ValueSource(
      strings = {
        "trabajo",
        "TRABAJO",
        " Por  el trabajo ",
        "tra\u200bbajo",
        "Trabajos",
        "trabajo completo",
        "ｔｒａｂａｊｏ",
        "hora(s)",
        "Día",
        "unidad",
        "m²",
        "Metros cuadrados"
      })
  void unNombreDeLaListaNoEsUnaUnidadPropia(String nombre) {
    assertThat(UnidadPrecio.equivalenteA(nombre)).isPresent();
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "persona",
        "sesión",
        "metro",
        "medio día",
        "hora y media",
        "trabajador",
        "m3",
        "por"
      })
  void unNombrePropioSeConserva(String nombre) {
    assertThat(UnidadPrecio.equivalenteA(nombre)).isEmpty();
    assertThat(
            ReglasDePrecio.resolver(solicitud("500", FIJO, OTRA, nombre, null), null)
                .unidadPersonalizada())
        .isEqualTo(nombre);
  }

  @Test
  void sinNingunDatoDePrecioQuedaAConvenirYNegociable() {
    PrecioDeServicio precio =
        ReglasDePrecio.resolver(solicitud(null, null, null, null, null), null);

    assertThat(precio.modalidad()).isEqualTo(A_CONVENIR);
    assertThat(precio.negociable()).isTrue();
    assertThat(precio).isEqualTo(PrecioDeServicio.aConvenir());
  }

  @Test
  void unaReferenciaNoAdmiteUnidadNiSustituyeUnPrecioYaDefinido() {
    var referencia =
        new PrecioDeServicio(new BigDecimal("500.00"), Moneda.NIO, null, null, null, null);
    var fijo =
        new PrecioDeServicio(new BigDecimal("500.00"), Moneda.NIO, FIJO, TRABAJO, null, false);

    assertThat(ReglasDePrecio.resolver(solicitud("500", REFERENCIA, null, null, null), referencia))
        .isEqualTo(referencia);
    for (var caso :
        Stream.of(
                Arguments.of(solicitud("500", REFERENCIA, HORA, null, null), referencia),
                Arguments.of(solicitud("500", REFERENCIA, null, null, null), fijo))
            .toList()) {
      assertThat(
              catchThrowableOfType(
                      ErrorDeAplicacion.class,
                      () ->
                          ReglasDePrecio.resolver(
                              (SolicitudDeServicio) caso.get()[0],
                              (PrecioDeServicio) caso.get()[1]))
                  .getCampo())
          .isEqualTo("modalidadPrecio");
    }
  }

  private static SolicitudDeServicio solicitud(
      String importe,
      ModalidadPrecio modalidad,
      UnidadPrecio unidad,
      String personalizada,
      Boolean negociable) {
    return new SolicitudDeServicio(
        "Nombre",
        "Descripción",
        1,
        null,
        importe == null ? null : new BigDecimal(importe),
        null,
        modalidad,
        unidad,
        personalizada,
        negociable,
        null);
  }
}
