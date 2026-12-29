package com.moica.constancia.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

class PropiedadesDeConstanciaTest {

  @ParameterizedTest
  @NullSource
  @ValueSource(strings = {"", "  "})
  void sinDireccionQuedaSinConfigurarYNoDetieneElArranque(String vacia) {
    assertThat(new PropiedadesDeConstancia(vacia).estaConfigurada()).isFalse();
  }

  @ParameterizedTest
  @ValueSource(strings = {"https://moica.example", " https://moica.example/ "})
  void laPaginaDeComprobacionCuelgaDelOrigen(String origen) {
    PropiedadesDeConstancia propiedades = new PropiedadesDeConstancia(origen);

    assertThat(propiedades.estaConfigurada()).isTrue();
    assertThat(propiedades.comprobacion()).hasToString("https://moica.example/verificar");
  }

  @Test
  void enDesarrolloAdmiteLaDireccionLocal() {
    assertThat(new PropiedadesDeConstancia("http://localhost:5173").comprobacion())
        .hasToString("http://localhost:5173/verificar");
    assertThat(new PropiedadesDeConstancia("http://localhost:65535").estaConfigurada()).isTrue();
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "moica.example",
        "ftp://moica.example",
        "https://",
        "https://moica.example/app",
        "https://moica.example?x=1",
        "https://moica.example#x",
        "https://ana:clave@moica.example",
        "https://moica example",
        "https://moica.example:0",
        "https://moica.example:65536",
        "https://moica.example:"
      })
  void unaDireccionQueNoSePodriaAbrirDetieneElArranque(String invalida) {
    assertThatThrownBy(() -> new PropiedadesDeConstancia(invalida))
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("MOICA_URL_PUBLICA");
  }
}
