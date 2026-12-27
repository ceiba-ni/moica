package com.moica.solicitud.entity;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.stream.Stream;
import org.junit.jupiter.api.Test;

class CodigoDeConstanciaTest {

  @Test
  void cadaCodigoEsDistintoYNoUsaCaracteresQueSeConfundan() {
    var codigos = Stream.generate(CodigoDeConstancia::nuevo).limit(2000).toList();

    assertThat(codigos)
        .doesNotHaveDuplicates()
        .allMatch(codigo -> codigo.matches("MOI(-[2-9A-HJKMNP-TV-Z]{4}){3}"));
  }
}
