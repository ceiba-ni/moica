package com.moica.constancia.entity;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Optional;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class CodigoDeConstanciaTest {

  @Test
  void cadaCodigoEsDistintoYNoUsaCaracteresQueSeConfundan() {
    var codigos = Stream.generate(CodigoDeConstancia::nuevo).limit(2000).toList();

    assertThat(codigos)
        .doesNotHaveDuplicates()
        .allMatch(codigo -> codigo.matches("MOI(-[2-9A-HJKMNP-TV-Z]{4}){3}"))
        .allMatch(codigo -> CodigoDeConstancia.leer(codigo).equals(Optional.of(codigo)));
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "MOI-7K4Q-9XPD-2M3T",
        "moi-7k4q-9xpd-2m3t",
        "  MOI 7K4Q 9XPD 2M3T ",
        "7K4Q-9XPD-2M3T",
        "7k4q9xpd2m3t"
      })
  void seLeeComoSeaQueLoHayanCopiado(String escrito) {
    assertThat(CodigoDeConstancia.leer(escrito)).contains("MOI-7K4Q-9XPD-2M3T");
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "",
        "MOI",
        "MOI-7K4Q-9XPD",
        "MOI-7K4Q-9XPD-2M3T-7K4Q",
        "MOI-7K4Q-9XPD-2M3O",
        "ABC-7K4Q-9XPD-2M3T",
        "MOI-7K4Q-9XPD-2M3%"
      })
  void loQueNoPuedeSerUnCodigoNoSeAdivina(String escrito) {
    assertThat(CodigoDeConstancia.leer(escrito)).isEmpty();
  }
}
