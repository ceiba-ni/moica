package com.moica.servicio;

import static org.assertj.core.api.Assertions.assertThat;

import com.moica.NavegadorDePrueba;
import java.net.http.HttpResponse;
import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.Statement;
import java.time.Duration;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.stream.IntStream;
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
        "C # y C ++; c# y c++",
        "C Sharp, C-Sharp y C♯; c# c# y c#",
        "C++17 y C#10; c++ 17 y c# 10",
        "Vitamina C #salud; vitamina c salud",
        "Java Script, java-script y JAVA SCRIPT; javascript javascript y javascript",
        "Java, script de Bash; java script de bash",
        "Node JS, NodeJS, Node-js y Node .js; node.js node.js node.js y node.js",
        "ASP .NET, asp net y AspNet; asp.net asp.net y asp.net",
        "Word Press, Photo Shop, Auto CAD y Wi-Fi; wordpress photoshop autocad y wifi",
        "auto cadena; auto cadena",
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
  }

  @ParameterizedTest
  @CsvSource({
    "frenos frenos frenos,frenos",
    "freno frenos,freno",
    "frenos y frenos,frenos",
    "frenos toyota y de frenos,frenos toyota",
    "toyota toyota frenos,toyota frenos",
    "reparacion de de frenos,reparacion de frenos",
  })
  void repetirAlgoEnLaBusquedaNoCambiaNingunResultadoNiSuOrden(String repetida, String una) {
    publicar("Mecánica", "Z frenos frenos frenos", "Taller", "Toyota");
    publicar("Mecánica", "Y frenos y frenos", "Taller");
    publicar("Mecánica", "X toyota toyota frenos", "Taller");
    publicar("Mecánica", "B reparación de frenos", "Taller");
    publicar("Mecánica", "A frenos", "Taller", "Toyota");
    publicar("Mecánica", "Con etiqueta", "Taller", "Frenos");
    publicar("Mecánica", "Con descripción", "Cambio de frenos toyota y reparación");

    JsonNode sinRepetir = porTexto(una);
    JsonNode repetido = porTexto(repetida);

    assertThat(completos(repetido)).isNotEmpty().isEqualTo(completos(sinRepetir));
    assertThat(parciales(repetido)).isEqualTo(parciales(sinRepetir));
  }

  @Test
  void laDescripcionSolaCompletaLoEscritoPeroNoAlcanzaParaUnaParcial() {
    publicar("Fontanería", "Retratos", "Granate y esmeralda");
    publicar("Fontanería", "Retablos", "Granate");
    publicar("Fontanería", "Granate fino", "Taller");

    JsonNode pagina = porTexto("granate esmeralda");

    assertThat(completos(pagina)).containsExactly("Retratos");
    assertThat(parciales(pagina)).containsExactly("Granate fino");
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

  /** Cada nombre con las grafías que I2 une y nada más: afinidad no es equivalencia. */
  private static final Map<String, List<String>> GRAFIAS =
      Map.of(
          "Java", List.of("Java"),
          "JavaScript", List.of("JavaScript", "Java Script", "JS"),
          "C", List.of("C"),
          "C#", List.of("C#", "C #", "C Sharp"),
          "C++", List.of("C++", "C ++"),
          "Node.js", List.of("Node.js", "Node JS", "NodeJS"));

  @Test
  void cadaNombreTecnicoSeReconoceEnTodosLosCamposYEnTodasSusGrafias() {
    Map<String, Set<String>> esperados = new HashMap<>();
    GRAFIAS.forEach(
        (nombre, grafias) -> {
          Set<String> propios = new HashSet<>();
          for (String grafia : grafias) {
            String clave = Integer.toHexString(grafia.hashCode());
            publicar("Otros", "Curso de " + grafia, "Nivel inicial");
            publicar("Otros", "Descripción " + clave, "Clases de " + grafia + " por la tarde");
            publicar("Otros", "Etiqueta " + clave, "Nivel inicial", grafia);
            propios.addAll(
                Set.of("Curso de " + grafia, "Descripción " + clave, "Etiqueta " + clave));
          }
          esperados.put(nombre, propios);
        });

    GRAFIAS.forEach(
        (nombre, grafias) -> {
          for (String escrita : grafias) {
            JsonNode pagina = explorar("?tamano=50&texto=" + codificar(escrita));
            assertThat(completos(pagina))
                .as(escrita)
                .containsExactlyInAnyOrderElementsOf(esperados.get(nombre));
            assertThat(parciales(pagina)).as(escrita).isEmpty();
            // La etiqueta exacta es otra búsqueda: solo mira las etiquetas.
            assertThat(completos(explorar("?tamano=50&etiqueta=" + codificar(escrita))))
                .as("etiqueta " + escrita)
                .hasSameSizeAs(grafias)
                .allMatch(titulo -> titulo.startsWith("Etiqueta "))
                .allMatch(esperados.get(nombre)::contains);
          }
        });
  }

  /**
   * Una grafía en dos partes de un nombre de una palabra se une también en los textos guardados. Si
   * se agrega otra equivalencia así, hay que decidir si entra en {@code palabras_de_busqueda}.
   */
  @Test
  void soloQuedanSueltasLasGrafiasQueNoSonNombresTecnicos() {
    assertThat(
            jdbc.queryForList(
                """
                SELECT clave FROM equivalencia_etiqueta
                WHERE clave LIKE '% %' AND clave_canonica NOT LIKE '% %'
                  AND palabras_de_busqueda(clave) <> palabras_de_busqueda(clave_canonica)
                """,
                String.class))
        .containsExactlyInAnyOrder("quince años", "xv años", "tabla roca", "la purisima");
  }

  @Test
  void variosNombresTecnicosJuntosSonConceptosDistintos() {
    publicar("Otros", "Solo uno", "Nivel inicial", "Java Script");
    publicar("Otros", "Los dos", "Nivel inicial", "Java", "Java Script");
    publicar("Otros", "Familia completa", "C, C ++ y C Sharp");
    publicar("Otros", "Sin la primera", "Clases", "C ++", "C #");

    assertThat(completos(porTexto("java javascript"))).containsExactly("Los dos");
    assertThat(parciales(porTexto("java javascript"))).containsExactly("Solo uno");
    assertThat(completos(porTexto("c c++ c#"))).containsExactly("Familia completa");
    assertThat(parciales(porTexto("c c++ c#"))).containsExactly("Sin la primera");
  }

  @Test
  void ignoraTildesMayusculasNumeroYReconoceLasEquivalencias() {
    publicar("Mecánica", "Escarabajos clásicos", "Restauración", "Volkswagen");
    publicar("Pintura y acabados", "PARED LISTA", "Acabado fino");

    assertThat(completos(porTexto("mecanicos vw"))).containsExactly("Escarabajos clásicos");
    assertThat(completos(porTexto("páredes"))).containsExactly("PARED LISTA");
  }

  /** La primera palabra que empieza igual no siempre es la buscada. */
  @Test
  void encuentraLaPalabraDespuesDeOtrasQueEmpiezanIgual() {
    publicar("Otros", "Eventos A", "Cocinero, cocineras y dos cocinas");
    publicar("Otros", "Eventos B", "Cocinero y cocineras");
    publicar("Otros", "Venta A", "Materialismo material");
    publicar("Otros", "Venta B", "Material materialismo");
    publicar("Otros", "Venta C", "Material material");
    publicar("Otros", "Venta D", "Materialismo materialista");
    publicar("Otros", "Motores y una moto", "Taller");
    publicar("Otros", "Motores", "Taller");
    publicar("Otros", "Techo A", "Tabla y roca", "Tablaroca");
    publicar("Otros", "Techo B", "Tablas de roca");
    publicar("Otros", "Techo C", "Tablas, tabla roca");

    for (String escrita : List.of("cocina", "cocinas")) {
      assertThat(completos(porTexto(escrita))).as(escrita).containsExactly("Eventos A");
    }
    for (String escrita : List.of("material", "materiales")) {
      assertThat(completos(porTexto(escrita)))
          .as(escrita)
          .containsExactly("Venta A", "Venta B", "Venta C");
    }
    for (String escrita : List.of("moto", "motos", "motocicleta")) {
      assertThat(completos(porTexto(escrita))).as(escrita).containsExactly("Motores y una moto");
    }
    for (String escrita : List.of("gypsum", "tablaroca", "tabla roca")) {
      assertThat(completos(porTexto(escrita))).as(escrita).containsExactly("Techo A", "Techo C");
    }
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

  @Test
  void admiteDocePalabrasClaveYRechazaMasSinRecortarlas() {
    publicar("Fontanería", "Cambio de tuberías", "Trabajo de prueba");
    String doce =
        "tuberías mecánico toyota frenos jardín pintura cerrajero tapizado andamio soldar vw boda";

    // Lo que se repite, su plural, su equivalente y los conectores no piden nada más.
    for (String admitida :
        List.of(doce, doce + " tubería", doce + " volkswagen", "de la " + doce + " y para bodas")) {
      assertThat(parciales(porTexto(admitida))).as(admitida).containsExactly("Cambio de tuberías");
    }

    HttpResponse<String> rechazada =
        abrirNavegador().get(RUTA_BUSQUEDA + "?texto=" + codificar(doce + " techo"));
    assertThat(rechazada.statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value());
    JsonNode error = json(rechazada).get("errores").get(0);
    assertThat(error.get("campo").asString()).isEqualTo("texto");
    assertThat(error.get("mensaje").asString()).contains("hasta 12 palabras clave");
  }

  /** Se detiene primero la consulta que busca y después la que arma las tarjetas. */
  @ParameterizedTest
  @ValueSource(strings = {"servicio_publicado", "imagen_servicio_publicado"})
  void unaBusquedaDetenidaSeCortaSueltaSuConexionYLaSiguienteResponde(String tabla)
      throws Exception {
    publicar("Fontanería", "Cambio de tuberías", "Trabajo de prueba");
    int aLaVez = 9; // La décima conexión del pool es la que toma el bloqueo.
    try (Connection ajena = Objects.requireNonNull(jdbc.getDataSource()).getConnection();
        Statement bloqueo = ajena.createStatement();
        ExecutorService visitantes = Executors.newFixedThreadPool(aLaVez)) {
      ajena.setAutoCommit(false);
      bloqueo.execute("LOCK TABLE " + tabla + " IN ACCESS EXCLUSIVE MODE");

      long inicio = System.nanoTime();
      List<Future<HttpResponse<String>>> pedidas =
          visitantes.invokeAll(
              Collections.nCopies(
                  aLaVez, () -> abrirNavegador().get(RUTA_BUSQUEDA + "?texto=tuberias")),
              20,
              TimeUnit.SECONDS);
      Duration tardaron = Duration.ofNanos(System.nanoTime() - inicio);

      for (Future<HttpResponse<String>> pedida : pedidas) {
        assertThat(pedida.isCancelled()).as("sin tiempo máximo").isFalse();
        assertThat(pedida.get().statusCode()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE.value());
        assertThat(codigoDeError(pedida.get())).isEqualTo("BUSQUEDA_DEMORADA");
      }
      // La web espera diez segundos: tiene que llegarle la respuesta y no su propio corte.
      assertThat(tardaron).isLessThan(Duration.ofSeconds(8));
      Integer pendientes =
          jdbc.queryForObject(
              "SELECT count(*) FROM pg_stat_activity"
                  + " WHERE wait_event_type = 'Lock' AND datname = current_database()",
              Integer.class);
      assertThat(pendientes).as("consultas que siguen en PostgreSQL").isZero();
    }
    assertThat(completos(porTexto("tuberías"))).containsExactly("Cambio de tuberías");
  }

  @Test
  void diezBusquedasDetenidasNoImpidenAbrirUnServicio() throws Exception {
    long servicio = publicar("Fontanería", "Cambio de tuberías", "Trabajo de prueba", "bodas");
    int aLaVez = 10;
    try (Connection ajena = Objects.requireNonNull(jdbc.getDataSource()).getConnection();
        Statement sentencia = ajena.createStatement();
        ExecutorService visitantes = Executors.newFixedThreadPool(aLaVez)) {
      ajena.setAutoCommit(false);
      // Solo la leen las búsquedas por etiqueta: abrir un servicio no espera por este bloqueo.
      sentencia.execute("LOCK TABLE relacion_etiqueta IN ACCESS EXCLUSIVE MODE");
      List<Future<HttpResponse<String>>> pedidas =
          IntStream.range(0, aLaVez)
              .mapToObj(
                  i ->
                      visitantes.submit(
                          () -> abrirNavegador().get(RUTA_BUSQUEDA + "?etiqueta=bodas")))
              .toList();
      esperarDetenidas(sentencia, 6);

      HttpResponse<String> abierto = abrirNavegador().get(RUTA_SERVICIOS_PUBLICOS + "/" + servicio);

      assertThat(abierto.statusCode()).isEqualTo(HttpStatus.OK.value());
      assertThat(pedidas).as("se abrió sin esperar a ninguna búsqueda").noneMatch(Future::isDone);
      ajena.rollback();
      for (Future<HttpResponse<String>> pedida : pedidas) {
        assertThat(pedida.get().statusCode()).isEqualTo(HttpStatus.OK.value());
      }
    }
  }

  private static void esperarDetenidas(Statement sentencia, int cuantas) throws Exception {
    long limite = System.nanoTime() + TimeUnit.SECONDS.toNanos(3);
    int detenidas = 0;
    while (detenidas < cuantas && System.nanoTime() < limite) {
      Thread.sleep(20);
      try (ResultSet cuenta =
          sentencia.executeQuery(
              "SELECT count(*) FROM pg_locks WHERE NOT granted"
                  + " AND relation = 'relacion_etiqueta'::regclass")) {
        cuenta.next();
        detenidas = cuenta.getInt(1);
      }
    }
    assertThat(detenidas).as("búsquedas detenidas").isGreaterThanOrEqualTo(cuantas);
  }

  @ParameterizedTest
  @ValueSource(strings = {RUTA_BUSQUEDA, RUTA_SERVICIOS_PUBLICOS})
  void unCaracterNuloEsUnErrorDeQuienBuscaYNoUnFallo(String ruta) {
    publicar("Fontanería", "Cambio de tuberías", "Trabajo de prueba");
    NavegadorDePrueba visitante = abrirNavegador();

    for (String texto : List.of("a%00b", "%00", "tuberias%00")) {
      HttpResponse<String> respuesta = visitante.get(ruta + "?texto=" + texto);
      assertThat(respuesta.statusCode()).as(texto).isEqualTo(HttpStatus.BAD_REQUEST.value());
      assertThat(codigoDeError(respuesta)).isEqualTo("VALIDACION");
      assertThat(json(respuesta).get("errores").get(0).get("campo").asString()).isEqualTo("texto");
    }
    // En una etiqueta no llega a la base: los caracteres que no se ven se ignoran, como al crearla.
    assertThat(visitante.get(ruta + "?etiqueta=to%00yota").statusCode())
        .isEqualTo(HttpStatus.OK.value());
    assertThat(visitante.get(ruta + "?texto=tuber%C3%ADas").body()).contains("Cambio de tuberías");
  }

  @Test
  void inglesEIngleSonPalabrasDistintasConTildeOSinElla() {
    publicar("Idiomas", "Clases de inglés", "Conversación y gramática");
    publicar("Fontanería", "Depilación de ingle", "Trabajo de prueba");

    for (String escrito : List.of("inglés", "ingles", "INGLÉS", "clases de inglés")) {
      JsonNode pagina = porTexto(escrito);
      assertThat(completos(pagina)).as(escrito).containsExactly("Clases de inglés");
      assertThat(parciales(pagina)).as(escrito).isEmpty();
    }
    assertThat(completos(porTexto("ingleses"))).containsExactly("Clases de inglés");
    for (String escrito : List.of("ingle", "depilación de ingle")) {
      assertThat(completos(porTexto(escrito))).as(escrito).containsExactly("Depilación de ingle");
    }
  }
}
