package com.moica.catalogo;

import static org.assertj.core.api.Assertions.assertThat;

import com.moica.prestador.EscenarioDePrestador;
import java.net.http.HttpResponse;
import java.util.stream.StreamSupport;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** El catálogo de categorías, público y determinista. */
class CatalogoDeServiciosIT extends EscenarioDePrestador {

  private static final String RUTA = "/api/catalogos/categorias";

  @Test
  void entregaElCatalogoAprobadoSinSesionConOtrosAlFinal() {
    HttpResponse<String> respuesta = abrirNavegador().get(RUTA);

    assertThat(respuesta.statusCode()).isEqualTo(HttpStatus.OK.value());
    JsonNode categorias = json(respuesta);
    assertThat(categorias).hasSize(11);
    int opciones = 0;
    for (JsonNode categoria : categorias) {
      JsonNode subcategorias = categoria.get("subcategorias");
      opciones += subcategorias.size();
      assertThat(subcategorias.get(subcategorias.size() - 1).get("nombre").asString())
          .isEqualTo("Otros");
    }
    assertThat(opciones).isEqualTo(61);
    assertThat(nombresDe(categoria(categorias, "Mascotas").get("subcategorias")))
        .containsExactly("Adiestramiento", "Cuido y paseos", "Higiene y estética", "Otros");
  }

  @Test
  void noEsUnaRutaMutable() {
    HttpResponse<String> respuesta = navegador.post(RUTA, java.util.Map.of("nombre", "Nueva"));

    assertThat(respuesta.statusCode())
        .isIn(
            HttpStatus.UNAUTHORIZED.value(),
            HttpStatus.FORBIDDEN.value(),
            HttpStatus.METHOD_NOT_ALLOWED.value());
  }

  private static JsonNode categoria(JsonNode categorias, String nombre) {
    return StreamSupport.stream(categorias.spliterator(), false)
        .filter(nodo -> nombre.equals(nodo.get("nombre").asString()))
        .findFirst()
        .orElseThrow();
  }

  private static Iterable<String> nombresDe(JsonNode nodos) {
    return StreamSupport.stream(nodos.spliterator(), false)
        .map(nodo -> nodo.get("nombre").asString())
        .toList();
  }
}
