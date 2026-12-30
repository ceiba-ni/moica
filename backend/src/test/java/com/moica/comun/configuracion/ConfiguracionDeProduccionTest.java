package com.moica.comun.configuracion;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moica.auth.seguridad.PropiedadesDeSeguridad;
import com.moica.constancia.service.PropiedadesDeConstancia;
import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class ConfiguracionDeProduccionTest {

  private static final PropiedadesDeConstancia SIN_CONSTANCIAS = new PropiedadesDeConstancia("");

  @Test
  void aceptaCookieSeguraYSoporteConfigurado() {
    assertThatCode(
            () ->
                new ConfiguracionDeProduccion(
                    seguridad(true), soporte("demo@example.org"), SIN_CONSTANCIAS))
        .doesNotThrowAnyException();
  }

  @Test
  void rechazaCookieInsegura() {
    assertThatThrownBy(
            () ->
                new ConfiguracionDeProduccion(
                    seguridad(false), soporte("demo@example.org"), SIN_CONSTANCIAS))
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("MOICA_COOKIE_SEGURA");
  }

  @Test
  void rechazaSoporteDeEjemplo() {
    assertThatThrownBy(
            () ->
                new ConfiguracionDeProduccion(
                    seguridad(true), soporte(" SOPORTE@moica.ni "), SIN_CONSTANCIAS))
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("MOICA_SOPORTE_CANAL");
  }

  @Test
  void aceptaUnaDireccionPublicaConHttps() {
    assertThatCode(() -> conDireccionPublica("https://moica.example")).doesNotThrowAnyException();
  }

  @ParameterizedTest
  @ValueSource(strings = {"http://localhost:5173", "http://moica.example"})
  void rechazaImprimirUnaDireccionSinHttps(String direccion) {
    assertThatThrownBy(() -> conDireccionPublica(direccion))
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("MOICA_URL_PUBLICA");
  }

  private ConfiguracionDeProduccion conDireccionPublica(String direccion) {
    return new ConfiguracionDeProduccion(
        seguridad(true), soporte("demo@example.org"), new PropiedadesDeConstancia(direccion));
  }

  private PropiedadesDeSeguridad seguridad(boolean segura) {
    return new PropiedadesDeSeguridad("x".repeat(32), Duration.ofDays(7), segura);
  }

  private PropiedadesDeSoporte soporte(String canal) {
    return new PropiedadesDeSoporte(canal);
  }
}
