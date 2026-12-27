package com.moica.servicio;

import static org.assertj.core.api.Assertions.assertThat;

import com.moica.NavegadorDePrueba;
import java.net.http.HttpResponse;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** Relevancia, bloques y filtros de la exploración pública (#118, C1 a C5). */
class BusquedaPorRelevanciaIT extends EscenarioDeBusqueda {

  @ParameterizedTest
  @CsvSource(
      delimiter = ';',
      value = {
        "Mecánico (Toyota) a domicilio.; mecanico toyota a domicilio",
        "UÑAS acrílicas; uñas acrilicas",
        "C#, C++ y Node.js...; c# c++ y node.js",
        "C # y C ++; c # y c ++",
        "#bodas ##Bodas; bodas bodas",
        "inglés+francés; ingles frances",
        "post-obra/limpieza; post obra limpieza",
        ".NET y ASP.NET; net y asp.net",
        "100% garantizado_ya; 100 garantizado ya",
        "20 m²; 20 m2",
      })
  void lasPalabrasDeBusquedaConservanLoQueDistingueUnNombre(String texto, String palabras) {
    assertThat(jdbc.queryForObject("SELECT btrim(palabras_de_busqueda(?))", String.class, texto))
        .isEqualTo(palabras);
  }

  @Test
  void ordenaPorNivelesYNingunaParcialSuperaAUnaCompleta() {
    publicar("Fotografía", "Fotografía de bodas y bodas de plata", "Álbum impreso", "Bodas");
    publicar("Fotografía", "Retratos", "Coordino maquillaje para bodas");
    publicar("Maquillaje y estética", "Novias radiantes", "Atención en salón", "Bodas");
    publicar("Otros", "Maquillaje para bodas", "Paquete completo");
    publicar("Fontanería", "Destape de tuberías", "También atendemos bodas");

    JsonNode pagina = porTexto("maquillaje para bodas");

    assertThat(completos(pagina))
        .containsExactly("Maquillaje para bodas", "Novias radiantes", "Retratos");
    assertThat(parciales(pagina)).containsExactly("Fotografía de bodas y bodas de plata");
    assertThat(pagina.get("orden").asString()).isEqualTo("RELEVANCIA");
    assertThat(pagina.get("totalCompletos").asInt()).isEqualTo(3);
    assertThat(pagina.get("totalParciales").asInt()).isEqualTo(1);
  }

  @Test
  void encuentraLosTresConceptosAunqueLaMarcaSoloEsteEnUnaEtiqueta() {
    publicar("Mecánica", "Taller de frenos", "Atención a domicilio", "Toyota");
    publicar("Mecánica", "Mecánica general", "Taller", "Toyota", "A domicilio");
    publicar("Mecánica", "Mecánico Toyota certificado", "En el taller");
    publicar("Limpieza residencial", "Limpieza a domicilio", "Casas");

    JsonNode pagina = porTexto("mecánico Toyota a domicilio");

    assertThat(completos(pagina)).containsExactly("Mecánica general", "Taller de frenos");
    assertThat(pagina.get("completos").get(0).get("etiquetaCoincidente").asString())
        .isEqualTo("Toyota");
    // La que cumple dos de los tres va antes que la que cumple uno.
    assertThat(parciales(pagina))
        .containsExactly("Mecánico Toyota certificado", "Limpieza a domicilio");
  }

  @Test
  void elTituloYLaEspecialidadPesanMasQueUnaEtiqueta() {
    publicar("Otros", "A etiqueta", "Nada", "Fontanería");
    publicar("Fontanería", "B especialidad", "Nada");
    publicar("Otros", "C fontanería", "Nada");
    publicar("Otros", "D descripción", "Hago fontanería");

    assertThat(completos(porTexto("fontanería")))
        .containsExactly("C fontanería", "B especialidad", "A etiqueta", "D descripción");
  }

  @Test
  void repetirTerminosOAcumularEtiquetasNoDaVentajaYNoTenerlasNoResta() {
    publicar(
        "Mecánica", "Z frenos frenos frenos", "Frenos, frenos", "Frenos", "Toyota", "Motos", "ABS");
    publicar("Mecánica", "A frenos", "Taller");

    assertThat(completos(porTexto("frenos"))).containsExactly("A frenos", "Z frenos frenos frenos");
    assertThat(completos(porTexto("frenos frenos frenos"))).hasSize(2);
  }

  @Test
  void laFechaLosTrabajosYLasCalificacionesNoCambianLaRelevancia() {
    long viejo = publicar("Mecánica", "Alfa frenos", "Taller");
    long estrella = publicarDe(prestador("Estrella"), "Mecánica", "Beta frenos", "Taller");
    publicadoEl(viejo, "2020-01-01T00:00:00Z");
    calificar(prestador("Estrella"), "PRESTADOR", estrella, 40, 200);

    assertThat(completos(porTexto("frenos"))).containsExactly("Alfa frenos", "Beta frenos");
  }

  @ParameterizedTest
  @ValueSource(strings = {"a", "para la", "de", "#", "%", "_", "..."})
  void unConectorSoloNoDevuelveNada(String texto) {
    publicar("Fontanería", "Reparación de la bomba para el agua", "100% garantizado");

    JsonNode pagina = porTexto(texto);

    assertThat(completos(pagina)).isEmpty();
    assertThat(parciales(pagina)).isEmpty();
  }

  @Test
  void distingueLosNombresTecnicos() {
    publicar("Desarrollo de software", "Clases de Java", "Nivel inicial");
    publicar("Desarrollo de software", "Clases de JavaScript", "Nivel inicial");
    publicar("Desarrollo de software", "Clases de C", "Nivel inicial");
    publicar("Desarrollo de software", "Clases de C++", "Nivel inicial");
    publicar("Desarrollo de software", "Clases de C#", "Nivel inicial");
    publicar("Desarrollo de software", "Clases de Node.js", "Nivel inicial");

    assertThat(completos(porTexto("java"))).containsExactly("Clases de Java");
    assertThat(completos(porTexto("java script"))).containsExactly("Clases de JavaScript");
    assertThat(completos(porTexto("js"))).containsExactly("Clases de JavaScript");
    assertThat(completos(porTexto("C"))).containsExactly("Clases de C");
    assertThat(completos(porTexto("c++"))).containsExactly("Clases de C++");
    assertThat(completos(porTexto("c sharp"))).containsExactly("Clases de C#");
    assertThat(completos(porTexto("nodejs"))).containsExactly("Clases de Node.js");
    for (String escrito : List.of("java", "java script", "C", "c++", "c sharp", "nodejs")) {
      assertThat(parciales(porTexto(escrito))).as(escrito).isEmpty();
    }
  }

  @Test
  void ignoraTildesMayusculasNumeroYReconoceLasEquivalencias() {
    publicar("Mecánica", "Escarabajos clásicos", "Restauración", "Volkswagen");
    publicar("Pintura y acabados", "PARED LISTA", "Acabado fino");

    assertThat(completos(porTexto("mecanicos vw"))).containsExactly("Escarabajos clásicos");
    assertThat(completos(porTexto("páredes"))).containsExactly("PARED LISTA");
  }

  @Test
  void siSoloHayParcialesLoDicenLosTotales() {
    publicar("Fotografía", "Fotografía de bodas", "Álbum");

    JsonNode pagina = porTexto("maquillaje para bodas");

    assertThat(completos(pagina)).isEmpty();
    assertThat(pagina.get("totalCompletos").asInt()).isZero();
    assertThat(parciales(pagina)).containsExactly("Fotografía de bodas");
  }

  @Test
  void losFiltrosSeAplicanEnLosDosBloquesAntesDePaginar() {
    long lejos = prestador("Tipitapa");
    jdbc.update(
        "UPDATE perfil_prestador SET id_municipio_principal ="
            + " (SELECT id_municipio FROM municipio WHERE nombre = 'Tipitapa')"
            + " WHERE id_prestador = ?",
        lejos);
    publicarDe(lejos, "Maquillaje y estética", "Maquillaje de bodas en Tipitapa", "X", "Bodas");
    publicarDe(lejos, "Fotografía", "Fotos de bodas en Tipitapa", "X", "Bodas");
    long secundaria = publicar("Fotografía", "Fotos y maquillaje de bodas", "X", "Boda");
    jdbc.update(
        "UPDATE servicio_publicado SET id_categoria_secundaria = ? WHERE id_servicio_publicado = ?",
        idCategoria("Eventos"),
        secundaria);
    publicar("Fotografía", "Fotos de bodas", "X", "Bodas");
    publicar("Fotografía", "Fotos de bodas sin etiqueta", "X");

    String consulta = "?texto=" + codificar("maquillaje bodas");
    JsonNode managua =
        explorar(consulta + "&etiqueta=bodas&tamano=1&idMunicipio=" + idMunicipioManagua());
    assertThat(completos(managua)).containsExactly("Fotos y maquillaje de bodas");
    assertThat(managua.get("totalCompletos").asInt()).isEqualTo(1);
    assertThat(managua.get("totalParciales").asInt()).isEqualTo(1);

    // Coincide por texto, etiqueta y categoría secundaria a la vez, y sale una sola vez.
    JsonNode eventos = explorar(consulta + "&etiqueta=bodas&idCategoria=" + idCategoria("Eventos"));
    assertThat(completos(eventos)).containsExactly("Fotos y maquillaje de bodas");
    assertThat(parciales(eventos)).isEmpty();

    // La subcategoría es solo la de la principal.
    Integer deEventos =
        jdbc.queryForObject(
            "SELECT min(id_subcategoria_servicio) FROM subcategoria_servicio"
                + " WHERE id_categoria_servicio = ?",
            Integer.class,
            idCategoria("Eventos"));
    assertThat(completos(explorar("?idSubcategoria=" + deEventos))).isEmpty();
  }

  @Test
  void soloBuscaEntreLoVisible() {
    publicar("Fontanería", "Visible", "Tuberías");
    for (String ocultar :
        List.of(
            "UPDATE servicio_publicado SET estado = 'INACTIVO' WHERE id_prestador = ?",
            "UPDATE perfil_prestador SET disponibilidad = 'NO_DISPONIBLE' WHERE id_prestador = ?",
            "UPDATE perfil_prestador SET nivel_verificacion = 'SIN_VERIFICAR'"
                + " WHERE id_prestador = ?",
            "UPDATE usuario SET estado_cuenta = 'SUSPENDIDA_PERMANENTE' WHERE id_usuario = ?")) {
      long oculto = prestador("Oculto " + ocultar.hashCode());
      publicarDe(oculto, "Fontanería", "Oculto", "Tuberías", "Bodas");
      jdbc.update(ocultar, oculto);
    }

    assertThat(completos(explorar(""))).containsExactly("Visible");
    JsonNode buscado = porTexto("tuberías bodas");
    assertThat(completos(buscado)).isEmpty();
    assertThat(buscado.get("totalParciales").asInt()).isZero();
  }

  @ParameterizedTest
  @CsvSource({
    "precioMaximo=0,VALIDACION",
    "precioMaximo=499.999,VALIDACION",
    "precioMaximo=1e3,VALIDACION",
    "precioMaximo=10000000000,VALIDACION",
    "precioMaximo=mucho,SOLICITUD_INVALIDA",
    "pagina=0,VALIDACION",
    "tamano=0,VALIDACION",
    "tamano=51,VALIDACION",
    "orden=barato,SOLICITUD_INVALIDA",
  })
  void rechazaLoQueNoPuedeAplicar(String consulta, String codigo) {
    HttpResponse<String> respuesta = abrirNavegador().get(RUTA_BUSQUEDA + "?" + consulta);

    assertThat(respuesta.statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value());
    assertThat(codigoDeError(respuesta)).isEqualTo(codigo);
  }

  @Test
  void elTextoAdmiteUnTituloEnteroYNoMas() {
    NavegadorDePrueba visitante = abrirNavegador();
    assertThat(visitante.get(RUTA_BUSQUEDA + "?texto=" + "a".repeat(150)).statusCode())
        .isEqualTo(HttpStatus.OK.value());
    assertThat(visitante.get(RUTA_BUSQUEDA + "?texto=" + "a".repeat(151)).statusCode())
        .isEqualTo(HttpStatus.BAD_REQUEST.value());
  }
}
