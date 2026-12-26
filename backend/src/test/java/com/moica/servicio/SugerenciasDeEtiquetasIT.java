package com.moica.servicio;

import static org.assertj.core.api.Assertions.assertThat;

import com.moica.catalogo.service.ClaveDeEtiqueta;
import java.net.URLEncoder;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/**
 * Sugerencias de etiquetas (#115, 94 B a 94.2 C): lista inicial y términos que ya usan cinco
 * prestadores visibles.
 *
 * <p>Los prestadores se insertan por SQL porque hacen falta muchos; las condiciones que los hacen
 * visibles son las mismas que comprueba {@code DescubrimientoIT}.
 */
class SugerenciasDeEtiquetasIT extends EscenarioDeServicio {

  private static final String RUTA = "/api/catalogos/etiquetas";

  @Test
  void lasInicialesSeSugierenSinUsosYPorSusEquivalentes() {
    assertThat(sugerencias("bod")).containsExactly("Bodas");
    assertThat(sugerencias("#bod")).containsExactly("Bodas");
    assertThat(sugerencias("BODA")).containsExactly("Bodas");
    assertThat(sugerencias("vestido")).containsExactly("Vestidos de novia");
    assertThat(sugerencias("matematicas")).containsExactly("Matemáticas");
    assertThat(sugerencias("tablaroca")).containsExactly("Gypsum");
    // Conocida para unir grafías, pero no inicial ni usada.
    assertThat(sugerencias("volks")).isEmpty();
  }

  @Test
  void sinContenidoSuficienteNoSugiereNada() {
    for (String escrito : List.of("", "#", " ", "b", "%%", "__", "zzzz")) {
      assertThat(sugerencias(escrito)).as("«%s»", escrito).isEmpty();
    }
    assertThat(json(navegador.get(RUTA))).isEmpty();
  }

  @Test
  void unTerminoNuevoApareceConCincoPrestadoresYDesapareceConCuatro() {
    for (int i = 1; i <= 4; i++) {
      servicioVisible(prestador(i), "Dron agrícola");
    }
    assertThat(sugerencias("dron a")).isEmpty();

    Long quinto = prestador(5);
    long servicio = servicioVisible(quinto, "dron agricola");
    assertThat(sugerencias("dron a")).containsExactly("Dron agrícola");

    jdbc.update(
        "DELETE FROM etiqueta_servicio_publicado WHERE id_servicio_publicado = ?", servicio);
    assertThat(sugerencias("dron a")).isEmpty();
  }

  @Test
  void variosServiciosDeUnaCuentaCuentanUnaSolaVez() {
    for (int i = 1; i <= 4; i++) {
      servicioVisible(prestador(i), "Termitas");
    }
    for (int i = 0; i < 6; i++) {
      servicioVisible(prestador(1), "Termitas");
    }
    assertThat(sugerencias("termi")).isEmpty();
  }

  @Test
  void lasGrafiasEquivalentesSumanEntreSiYLaCanonicaDaElNombre() {
    String[] grafias = {"VW", "Volkswagen", "volkswagen", "vw", "VOLKSWAGEN"};
    for (int i = 0; i < grafias.length; i++) {
      servicioVisible(prestador(i), grafias[i]);
    }
    assertThat(sugerencias("vw")).containsExactly("Volkswagen");
    assertThat(sugerencias("volks")).containsExactly("Volkswagen");
  }

  @Test
  void cadaCambioDeVisibilidadDescuentaEnElMomentoYVolverASerVisibleLoRecupera() {
    long servicio = 0;
    Long quinto = null;
    for (int i = 1; i <= 5; i++) {
      quinto = prestador(i);
      servicio = servicioVisible(quinto, "Termitas");
    }
    String[][] cambios = {
      {
        "UPDATE servicio_publicado SET estado = '%s' WHERE id_servicio_publicado = " + servicio,
        "INACTIVO",
        "ACTIVO"
      },
      {
        "UPDATE perfil_prestador SET disponibilidad = '%s' WHERE id_prestador = " + quinto,
        "NO_DISPONIBLE",
        "DISPONIBLE"
      },
      {
        "UPDATE perfil_prestador SET nivel_verificacion = '%s' WHERE id_prestador = " + quinto,
        "SIN_VERIFICAR",
        "VERIFICADO_BASICO"
      },
      {
        "UPDATE usuario SET estado_cuenta = '%s' WHERE id_usuario = " + quinto,
        "RESTRINGIDA_TEMPORAL",
        "ACTIVA"
      }
    };
    for (String[] cambio : cambios) {
      assertThat(sugerencias("termi")).containsExactly("Termitas");
      jdbc.update(cambio[0].formatted(cambio[1]));
      assertThat(sugerencias("termi")).as(cambio[1]).isEmpty();
      jdbc.update(cambio[0].formatted(cambio[2]));
    }
    assertThat(sugerencias("termi")).containsExactly("Termitas");
  }

  @Test
  void noRevelaGrafiasDeServiciosOcultosNiTerminosBajoElUmbral() {
    for (int i = 1; i <= 5; i++) {
      servicioVisible(prestador(i), "Termitas");
    }
    // Más prestadores escriben «TERMITAS», pero ninguno es visible.
    for (int i = 6; i <= 14; i++) {
      jdbc.update(
          "UPDATE servicio_publicado SET estado = 'INACTIVO' WHERE id_servicio_publicado = ?",
          servicioVisible(prestador(i), "TERMITAS", "Termitas secretas"));
    }
    servicioVisible(prestador(15), "Termitas raras");

    HttpResponse<String> respuesta = pedir("termi");
    assertThat(textos(respuesta)).containsExactly("Termitas");
    assertThat(respuesta.body()).doesNotContain("TERMITAS", "secretas", "raras", "idPrestador");
  }

  @Test
  void nombraLaGrafiaQueHoyUsanMasPrestadoresVisibles() {
    for (int i = 1; i <= 5; i++) {
      servicioVisible(prestador(i), "TERMITAS");
    }
    List<Long> otros = new ArrayList<>();
    for (int i = 6; i <= 11; i++) {
      otros.add(servicioVisible(prestador(i), "Termitas"));
    }
    assertThat(sugerencias("termi")).containsExactly("Termitas");

    // Quedan ocho prestadores, por encima del umbral, pero gana la otra escritura.
    for (Long servicio : otros.subList(0, 3)) {
      jdbc.update(
          "UPDATE servicio_publicado SET estado = 'INACTIVO' WHERE id_servicio_publicado = ?",
          servicio);
    }
    assertThat(sugerencias("termi")).containsExactly("TERMITAS");
  }

  /** Dos letras solo cuentan al empezar una palabra; los signos no son comodines. */
  @Test
  void buscaLoEscritoTalCualAlEmpezarUnaPalabraODentro() {
    for (int i = 1; i <= 5; i++) {
      servicioVisible(prestador(i), "Zócalo fino", "F#/OCaml");
    }
    assertThat(sugerencias("zo")).containsExactly("Zócalo fino");
    assertThat(sugerencias("oc")).isEmpty();
    assertThat(sugerencias("ocam")).containsExactly("F#/OCaml");
    assertThat(sugerencias("ocal")).containsExactly("Zócalo fino");
    assertThat(sugerencias("f#")).containsExactly("F#/OCaml");
    assertThat(sugerencias("z_c")).isEmpty();
    assertThat(sugerencias("z%o")).isEmpty();
  }

  @Test
  void ordenaPorCercaniaYDespuesPorPrestadoresDistintos() {
    // «Cachorros» es inicial y nadie la usa; «Cachorros grandes» la usan cinco.
    for (int i = 1; i <= 6; i++) {
      servicioVisible(prestador(i), "Perros guía");
      if (i <= 5) {
        servicioVisible(prestador(i), "Perros de caza");
      }
      servicioVisible(prestador(i), "Paseo de perros");
    }
    assertThat(sugerencias("perros"))
        .containsExactly("Perros", "Perros guía", "Perros de caza", "Paseo de perros");
    assertThat(sugerencias("erro")).startsWith("Paseo de perros").contains("Perros");
  }

  @Test
  void devuelveComoMuchoOcho() {
    for (int etiqueta = 1; etiqueta <= 10; etiqueta++) {
      for (int i = 1; i <= 5; i++) {
        servicioVisible(prestador(i), "Termo " + etiqueta);
      }
    }
    assertThat(sugerencias("termo")).hasSize(8);
  }

  @Test
  void exigenSesionYLasEquivalenciasSonLasDeLaBase() {
    for (String ruta : List.of(RUTA + "?texto=bod", RUTA + "/equivalencias")) {
      assertThat(abrirNavegador().get(ruta).statusCode())
          .isEqualTo(HttpStatus.UNAUTHORIZED.value());
    }
    var equivalencias = json(navegador.get(RUTA + "/equivalencias"));
    assertThat(equivalencias.get("boda").asString()).isEqualTo("bodas");
    assertThat(equivalencias.size())
        .isEqualTo(
            jdbc.queryForObject("SELECT count(*) FROM equivalencia_etiqueta", Integer.class));
  }

  /** Una clave mal escrita en la migración dejaría una sugerencia que no encuentra nada. */
  @Test
  void elVocabularioCargadoEsCoherenteConLaClaveDeLaAplicacion() {
    var conocidas = jdbc.queryForList("SELECT clave, nombre, inicial FROM etiqueta_conocida");
    assertThat(conocidas.stream().filter(fila -> (Boolean) fila.get("inicial")).count())
        .isBetween(60L, 80L);
    assertThat(conocidas)
        .allSatisfy(
            fila -> {
              String nombre = (String) fila.get("nombre");
              assertThat(ClaveDeEtiqueta.limpiar(nombre)).isEqualTo(nombre);
              assertThat(ClaveDeEtiqueta.de(nombre)).isEqualTo(fila.get("clave"));
            });
    assertThat(jdbc.queryForList("SELECT clave FROM equivalencia_etiqueta", String.class))
        .allSatisfy(clave -> assertThat(ClaveDeEtiqueta.de(clave)).isEqualTo(clave));
    // Un alias no es a la vez etiqueta conocida: no hay cadenas ni dos destinos.
    assertThat(
            jdbc.queryForList(
                "SELECT clave FROM equivalencia_etiqueta JOIN etiqueta_conocida USING (clave)",
                String.class))
        .isEmpty();
  }

  // --- Apoyos ----------------------------------------------------------------

  private HttpResponse<String> pedir(String escrito) {
    return navegador.get(RUTA + "?texto=" + URLEncoder.encode(escrito, StandardCharsets.UTF_8));
  }

  private List<String> sugerencias(String escrito) {
    return textos(pedir(escrito));
  }

  private List<String> textos(HttpResponse<String> respuesta) {
    assertThat(respuesta.statusCode()).isEqualTo(HttpStatus.OK.value());
    List<String> textos = new ArrayList<>();
    json(respuesta).forEach(texto -> textos.add(texto.asString()));
    return textos;
  }

  /** El prestador número {@code i}, verificado y disponible; se crea la primera vez. */
  private Long prestador(int i) {
    String correo = "popular" + i + "@moica.test";
    jdbc.update(
        "INSERT INTO usuario (nombre_completo, correo_electronico, clave_hash)"
            + " VALUES ('Prestador', ?, 'x') ON CONFLICT DO NOTHING",
        correo);
    Long id = idDe(correo);
    jdbc.update(
        """
        INSERT INTO perfil_prestador (id_prestador, nombre_publico, descripcion, tipo_prestador,
            id_municipio_principal, descripcion_cobertura, nivel_verificacion)
        VALUES (?, 'Taller', 'Descripción', 'INDEPENDIENTE', ?, 'Cobertura', 'VERIFICADO_BASICO')
        ON CONFLICT DO NOTHING
        """,
        id,
        idMunicipioManagua());
    return id;
  }

  private long servicioVisible(Long idPrestador, String... etiquetas) {
    long servicio =
        Objects.requireNonNull(
            jdbc.queryForObject(
                """
            INSERT INTO servicio_publicado
                (id_prestador, id_subcategoria_servicio, nombre, descripcion, estado)
            VALUES (?, ?, 'Servicio', 'Descripción', 'ACTIVO') RETURNING id_servicio_publicado
            """,
                Long.class,
                idPrestador,
                idSubcategoria("Fontanería")));
    for (int i = 0; i < etiquetas.length; i++) {
      jdbc.update(
          "INSERT INTO etiqueta_servicio_publicado (id_servicio_publicado, posicion, texto, clave)"
              + " VALUES (?, ?, ?, ?)",
          servicio,
          i + 1,
          etiquetas[i],
          ClaveDeEtiqueta.de(etiquetas[i]));
    }
    return servicio;
  }
}
