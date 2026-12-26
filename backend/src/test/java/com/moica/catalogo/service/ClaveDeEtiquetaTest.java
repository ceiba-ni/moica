package com.moica.catalogo.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.InputStream;
import java.util.stream.Stream;
import java.util.stream.StreamSupport;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * La tabla de casos es la misma que lee la prueba del frontend: si una de las dos funciones cambia
 * sola, falla su lado.
 */
class ClaveDeEtiquetaTest {

  static Stream<JsonNode> casos() throws IOException {
    try (InputStream tabla =
        ClaveDeEtiquetaTest.class.getResourceAsStream("/etiquetas/claves.json")) {
      return StreamSupport.stream(new ObjectMapper().readTree(tabla).spliterator(), false);
    }
  }

  @ParameterizedTest
  @MethodSource("casos")
  void limpiaLoEscritoYCalculaSuClave(JsonNode caso) {
    String visible = ClaveDeEtiqueta.limpiar(caso.get("escrito").asString());

    assertThat(visible).isEqualTo(caso.get("visible").asString());
    assertThat(ClaveDeEtiqueta.de(visible)).isEqualTo(caso.get("clave").asString());
    // Volver a limpiar o a calcular no cambia nada: lo guardado se compara con lo recibido.
    assertThat(ClaveDeEtiqueta.limpiar(visible)).isEqualTo(visible);
    assertThat(ClaveDeEtiqueta.de(caso.get("clave").asString()))
        .isEqualTo(caso.get("clave").asString());
  }
}
