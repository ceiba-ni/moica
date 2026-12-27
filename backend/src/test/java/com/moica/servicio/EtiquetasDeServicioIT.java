package com.moica.servicio;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moica.NavegadorDePrueba;
import jakarta.persistence.EntityManagerFactory;
import java.net.URLEncoder;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.CompletableFuture;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.SingleConnectionDataSource;
import tools.jackson.databind.JsonNode;

/** Etiquetas de un servicio (#115): escritura, lectura agrupada, detalle y búsqueda. */
class EtiquetasDeServicioIT extends EscenarioDeServicio {

  @Autowired private EntityManagerFactory fabrica;

  @AfterEach
  void retirarLoDeclaradoPorLaPrueba() {
    jdbc.update("DELETE FROM equivalencia_etiqueta WHERE clave LIKE 'zz%'");
    jdbc.update("DELETE FROM etiqueta_conocida WHERE clave LIKE 'zz%'");
  }

  // --- Escritura -------------------------------------------------------------

  @Test
  void guardaDeCeroACincoEnElOrdenEscrito() {
    assertThat(propias(idDe(crearServicio("Sin etiquetas")))).isEmpty();

    long id = crearCon("Técnico", "Lenovo", "#Teclados", "C#", "Node.js", "Términos nuevos");
    assertThat(propias(id))
        .containsExactly("Lenovo", "Teclados", "C#", "Node.js", "Términos nuevos");
  }

  @Test
  void tambienSeUsanEnOtros() {
    Integer otros =
        jdbc.queryForObject(
            """
            SELECT s.id_subcategoria_servicio FROM subcategoria_servicio s
            JOIN categoria_servicio c USING (id_categoria_servicio)
            WHERE s.nombre = 'Otros' AND c.nombre = 'Mascotas'
            """,
            Integer.class);
    Map<String, Object> cuerpo = solicitudDeServicio("Adiestramiento", otros);
    cuerpo.put("etiquetas", List.of("Obediencia", "Agility"));

    assertThat(navegador.post(RUTA_SERVICIOS_PROPIOS, cuerpo).statusCode())
        .isEqualTo(HttpStatus.CREATED.value());
  }

  @Test
  void unaSextaEtiquetaSeRechazaSinCambiarNadaDelServicio() {
    long id = crearCon("Original", "uno", "dos");
    Map<String, Object> cuerpo = solicitudDeServicioConPrecio("Otro", fontaneria(), "500");
    cuerpo.put("etiquetas", List.of("a1", "a2", "a3", "a4", "a5", "a6"));

    HttpResponse<String> respuesta = navegador.put(ruta(id), cuerpo);

    comprobarError(respuesta, "Podés agregar hasta cinco etiquetas.");
    JsonNode propio = json(navegador.get(ruta(id)));
    assertThat(propio.get("nombre").asString()).isEqualTo("Original");
    assertThat(propio.get("precioReferencia").isNull()).isTrue();
    assertThat(propias(id)).containsExactly("uno", "dos");

    assertThat(navegador.post(RUTA_SERVICIOS_PROPIOS, cuerpo).statusCode())
        .isEqualTo(HttpStatus.BAD_REQUEST.value());
    assertThat(json(navegador.get(RUTA_SERVICIOS_PROPIOS))).hasSize(1);
  }

  @Test
  void lasVariantesYLosSinonimosNoConsumenOtroCupo() {
    long id =
        crearCon(
            "Clases",
            "Matemáticas",
            "matematicas",
            "Boda",
            "BODAS",
            "Java",
            "JavaScript",
            "JS",
            "Física");

    assertThat(propias(id)).containsExactly("Matemáticas", "Boda", "Java", "JavaScript", "Física");
    assertThat(filas(id)).isEqualTo(5);
  }

  @Test
  void omitirConservaYUnaListaVaciaRetira() {
    long id = crearCon("Original", "Lenovo", "HP");

    Map<String, Object> cuerpo = solicitudDeServicio("Corregido", fontaneria());
    assertThat(navegador.put(ruta(id), cuerpo).statusCode()).isEqualTo(HttpStatus.OK.value());
    assertThat(propias(id)).containsExactly("Lenovo", "HP");

    cuerpo.put("etiquetas", null);
    navegador.put(ruta(id), cuerpo);
    assertThat(propias(id)).containsExactly("Lenovo", "HP");

    JsonNode vacio = editar(id, List.of());
    assertThat(vacio.get("etiquetas")).isEmpty();
    assertThat(filas(id)).isZero();

    // Volver a añadir una etiqueta retirada no tiene ninguna restricción.
    editar(id, List.of("Lenovo"));
    assertThat(propias(id)).containsExactly("Lenovo");
  }

  @Test
  void laFechaDeActualizacionCambiaSoloSiCambioLaLista() {
    long id = crearCon("Original", "Lenovo", "HP");
    Object antes = fechaDe(id);
    List<Long> filasAntes = idsDeFilas(id);

    editar(id, "Original", List.of("Lenovo", "HP"));
    assertThat(fechaDe(id)).isEqualTo(antes);
    assertThat(idsDeFilas(id)).isEqualTo(filasAntes);

    editar(id, "Original", List.of("HP", "Lenovo"));
    assertThat(fechaDe(id)).isNotEqualTo(antes);
    assertThat(propias(id)).containsExactly("HP", "Lenovo");
  }

  @Test
  void rechazaTiposAjenosAUnaListaDeTextos() {
    long id = crearCon("Original", "Lenovo");
    for (Object invalido :
        List.of(
            "Lenovo",
            "",
            5,
            true,
            Map.of("a", "b"),
            List.of(1),
            List.of(true, "HP"),
            List.of(List.of("HP")))) {
      Map<String, Object> cuerpo = solicitudDeServicio("Otro", fontaneria());
      cuerpo.put("etiquetas", invalido);
      assertThat(navegador.put(ruta(id), cuerpo).statusCode())
          .as("etiquetas = %s", invalido)
          .isEqualTo(HttpStatus.BAD_REQUEST.value());
    }
    List<String> conNulo = new ArrayList<>();
    conNulo.add(null);
    Map<String, Object> cuerpo = solicitudDeServicio("Otro", fontaneria());
    cuerpo.put("etiquetas", conNulo);
    comprobarError(navegador.put(ruta(id), cuerpo), "Escribí la etiqueta o quitala.");
    assertThat(propias(id)).containsExactly("Lenovo");
  }

  @Test
  void unTelefonoOUnEnlaceSeRechazanEnElCampoEtiquetas() {
    for (String contacto :
        List.of("Tel 8888 7777", "misitio.com", "asp.com", "tallerñ.com", "Tel 8888 y 7777")) {
      Map<String, Object> cuerpo = solicitudDeServicio("X", fontaneria());
      cuerpo.put("etiquetas", List.of("Lenovo", contacto));
      comprobarError(
          navegador.post(RUTA_SERVICIOS_PROPIOS, cuerpo),
          "Las etiquetas no admiten enlaces, correos ni teléfonos.");
    }
  }

  /** Compartir clave con la guardada no autoriza caracteres que se rechazan al crear. */
  @Test
  void unaEscrituraNuevaSeRevisaAunqueLaEtiquetaYaExistiera() {
    long id = crearCon("Original", "Lenovo", "C++");
    for (List<String> lista : List.of(List.of("Ⓛenovo", "C++"), List.of("Lenovo", "C＋＋"))) {
      Map<String, Object> cuerpo = solicitudDeServicio("Cambiado", fontaneria());
      cuerpo.put("etiquetas", lista);
      HttpResponse<String> respuesta = navegador.put(ruta(id), cuerpo);
      assertThat(respuesta.statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value());
    }
    assertThat(textosEnBase(id)).containsExactly("Lenovo", "C++");

    // Otra escritura admisible sí se guarda, y una anterior a los controles se conserva.
    editar(id, List.of("LENOVO", "C++"));
    jdbc.update("UPDATE etiqueta_servicio_publicado SET texto = 'Ⓛenovo' WHERE texto = 'LENOVO'");
    editar(id, null);
    editar(id, List.of("Ⓛenovo", "C#"));
    assertThat(textosEnBase(id)).containsExactly("Ⓛenovo", "C#");
  }

  @Test
  void otraCuentaNoPuedeCambiarlasYUnaRestringidaTampoco() {
    long id = crearCon("Propio", "Lenovo");
    Map<String, Object> cuerpo = solicitudDeServicio("Robado", fontaneria());
    cuerpo.put("etiquetas", List.of("HP"));

    NavegadorDePrueba otra = prestadorVerificado(CORREO_OTRA_PERSONA, administradora(CORREO_ADMIN));
    assertThat(otra.put(ruta(id), cuerpo).statusCode()).isEqualTo(HttpStatus.NOT_FOUND.value());

    restringirCuenta(CORREO);
    assertThat(navegador.put(ruta(id), cuerpo).statusCode())
        .isEqualTo(HttpStatus.FORBIDDEN.value());
    assertThat(textosEnBase(id)).containsExactly("Lenovo");
  }

  /** Las dos ediciones esperan la misma fila: queda una lista completa, nunca una mezcla. */
  @Test
  void dosEdicionesSimultaneasTerminanEnUnaDeLasDosListas() throws Exception {
    long id = crearCon("Original", "x1", "x2", "x3", "x4", "x5");
    List<String> una = List.of("a1", "a2", "a3", "a4", "a5");
    List<String> otra = List.of("b1", "b2", "b3", "b4", "b5");

    SingleConnectionDataSource conexion =
        new SingleConnectionDataSource(
            Objects.requireNonNull(Objects.requireNonNull(jdbc.getDataSource()).getConnection()),
            true);
    List<CompletableFuture<Integer>> ediciones = new ArrayList<>();
    try (var propia = conexion.getConnection()) {
      propia.setAutoCommit(false);
      new JdbcTemplate(conexion)
          .queryForList(
              "SELECT 1 FROM servicio_publicado WHERE id_servicio_publicado = ? FOR UPDATE", id);
      for (List<String> lista : List.of(una, otra)) {
        Map<String, Object> cuerpo = solicitudDeServicio("Original", fontaneria());
        cuerpo.put("etiquetas", lista);
        ediciones.add(
            CompletableFuture.supplyAsync(() -> navegador.put(ruta(id), cuerpo).statusCode()));
      }
      esperarAQueAlguienEspereUnBloqueo(jdbc);
      propia.commit();
    } finally {
      conexion.destroy();
    }

    assertThat(ediciones.stream().map(CompletableFuture::join)).containsOnly(HttpStatus.OK.value());
    assertThat(propias(id)).isIn(una, otra);
  }

  @Test
  void laBaseImpideUnaSextaFilaYUnaClaveRepetida() {
    long id = crearCon("Original", "a1", "a2", "a3", "a4", "a5");
    String insertar =
        "INSERT INTO etiqueta_servicio_publicado (id_servicio_publicado, posicion, texto, clave)"
            + " VALUES (?, ?, ?, ?)";
    assertThatThrownBy(() -> jdbc.update(insertar, id, 6, "a6", "a6"))
        .isInstanceOf(DataIntegrityViolationException.class);
    assertThatThrownBy(() -> jdbc.update(insertar, id, 5, "a6", "a6"))
        .isInstanceOf(DataIntegrityViolationException.class);

    long otro = crearCon("Otro", "a1");
    assertThatThrownBy(() -> jdbc.update(insertar, otro, 2, "A1", "a1"))
        .isInstanceOf(DataIntegrityViolationException.class);
  }

  // --- Equivalencias declaradas después --------------------------------------

  @Test
  void unaEquivalenciaPosteriorAgrupaSinReescribirYSeReduceSoloAlCambiarLaLista() {
    publicable();
    long id = crearCon("Maquillista", "ZZ boda", "ZZ bodas", "Social", "Peinado", "Acrílicas");
    activar(id);
    List<Long> originales = idsDeFilas(id);

    declararEquivalentes("zz boda", "zz bodas");
    assertThat(propias(id)).containsExactly("ZZ boda", "Social", "Peinado", "Acrílicas");
    assertThat(
            json(navegador.get(ruta(id)))
                .get("etiquetas")
                .get(0)
                .get("tambienEscritas")
                .get(0)
                .asString())
        .isEqualTo("ZZ bodas");
    assertThat(publicas(id)).containsExactly("ZZ boda", "Social", "Peinado", "Acrílicas");
    assertThat(coincidencias("etiqueta=zz+bodas")).containsExactly("Maquillista=ZZ boda");

    // Editar otra cosa, con la lista mostrada o sin ella, conserva las cinco filas.
    editar(id, "Maquillista", null);
    editar(id, "Maquillista", List.of("ZZ boda", "Social", "Peinado", "Acrílicas"));
    assertThat(idsDeFilas(id)).isEqualTo(originales);

    // Retirar la equivalencia en este punto devuelve las dos.
    jdbc.update("DELETE FROM equivalencia_etiqueta WHERE clave = 'zz boda'");
    assertThat(propias(id)).hasSize(5).startsWith("ZZ boda", "ZZ bodas");

    // Con ella vigente queda un cupo: la quinta entra, la sexta no.
    declararEquivalentes("zz boda", "zz bodas");
    Map<String, Object> seis = solicitudDeServicio("Maquillista", fontaneria());
    seis.put("etiquetas", List.of("ZZ boda", "Social", "Peinado", "Acrílicas", "XV", "Más"));
    assertThat(navegador.put(ruta(id), seis).statusCode())
        .isEqualTo(HttpStatus.BAD_REQUEST.value());
    assertThat(idsDeFilas(id)).isEqualTo(originales);

    editar(id, List.of("ZZ boda", "Social", "Peinado", "Acrílicas", "XV"));
    jdbc.update("DELETE FROM equivalencia_etiqueta WHERE clave = 'zz boda'");
    assertThat(propias(id)).containsExactly("ZZ boda", "Social", "Peinado", "Acrílicas", "XV");
  }

  @Test
  void quitarUnaEtiquetaAgrupadaQuitaElGrupoEntero() {
    long id = crearCon("Maquillista", "ZZ bodas", "Social", "ZZ boda");
    declararEquivalentes("zz boda", "zz bodas");
    assertThat(propias(id)).containsExactly("ZZ bodas", "Social");

    editar(id, List.of("Social"));
    jdbc.update("DELETE FROM equivalencia_etiqueta WHERE clave = 'zz boda'");
    assertThat(propias(id)).containsExactly("Social");
  }

  // --- Detalle y búsqueda ----------------------------------------------------

  @Test
  void seEncuentraDesdeElPrimerUsoPulsandoOEscribiendoLaEtiquetaCompleta() {
    publicable();
    publicarCon("Maquillaje de ocasión", "Boda");
    publicarCon("Reparación de equipos", "Lenovo");
    publicarCon("Otro servicio");

    for (String consulta :
        List.of(
            "etiqueta=Bodas", "etiqueta=%23bodas", "texto=bodas", "texto=%23bodas", "texto=BODA")) {
      assertThat(coincidencias(consulta))
          .as(consulta)
          .containsExactly("Maquillaje de ocasión=Boda");
    }
    assertThat(coincidencias("texto=lenovo")).containsExactly("Reparación de equipos=Lenovo");

    // Las frases combinadas quedan para #118.
    assertThat(coincidencias("texto=maquillaje+para+bodas")).isEmpty();
    // Escribir una parte sigue buscando solo en nombre y descripción.
    assertThat(coincidencias("texto=bod")).isEmpty();
  }

  @Test
  void elTextoConservaNombreYDescripcionYSoloNombraLaEtiquetaSiExplicaElResultado() {
    publicable();
    publicarCon("Fotos de bodas", "Bodas");
    publicarCon("Maquillaje", "Bodas");
    publicarCon("Salón para bodas");

    assertThat(coincidencias("texto=bodas"))
        .containsExactly("Fotos de bodas=null", "Maquillaje=Bodas", "Salón para bodas=null");
    assertThat(coincidencias("")).allMatch(resultado -> resultado.endsWith("=null"));
  }

  @Test
  void distingueNombresTecnicosParecidos() {
    publicable();
    publicarCon("S1", "Java");
    publicarCon("S2", "JavaScript");
    publicarCon("S3", "C");
    publicarCon("S4", "C++");
    publicarCon("S5", "C#");
    publicarCon("S6", ".NET");
    publicarCon("S7", "Arte sano");
    publicarCon("S8", "Artesano");

    assertThat(porEtiqueta("java")).containsExactly("S1");
    assertThat(porEtiqueta("Java Script")).containsExactly("S2");
    assertThat(porEtiqueta("C")).containsExactly("S3");
    assertThat(porEtiqueta("c ++")).containsExactly("S4");
    assertThat(porEtiqueta("C#")).containsExactly("S5");
    assertThat(porEtiqueta(".net")).containsExactly("S6");
    assertThat(porEtiqueta("NET")).isEmpty();
    assertThat(porEtiqueta("artesano")).containsExactly("S8");
    assertThat(porEtiqueta("Arte%")).isEmpty();
  }

  @Test
  void seCombinaConTodosLosFiltrosYNoCambiaElOrden() {
    publicable();
    long b = publicarCon("B laptops", "Lenovo", "HP", "Dell", "Asus", "Acer");
    publicarCon("A laptops", "Lenovo");
    publicarCon("C teclados", "Lenovo");
    Map<String, Object> electrico =
        solicitudDeServicio("D laptops", idSubcategoria("Electricidad"));
    electrico.put("etiquetas", List.of("Lenovo"));
    electrico.put("idCategoriaSecundaria", idCategoria("Tecnología"));
    activar(idDe(navegador.post(RUTA_SERVICIOS_PROPIOS, electrico)));

    assertThat(porEtiqueta("lenovo"))
        .containsExactly("A laptops", "B laptops", "C teclados", "D laptops");
    assertThat(nombres("etiqueta=lenovo&texto=laptops"))
        .containsExactly("A laptops", "B laptops", "D laptops");
    assertThat(nombres("etiqueta=lenovo&idCategoria=" + idCategoria("Tecnología")))
        .containsExactly("D laptops");
    assertThat(
            nombres(
                "etiqueta=lenovo&texto=laptops&idSubcategoria="
                    + fontaneria()
                    + "&idMunicipio="
                    + idMunicipioManagua()
                    + "&idCategoria="
                    + idCategoria("Construcción y reparaciones")))
        .containsExactly("A laptops", "B laptops");
    assertThat(nombres("etiqueta=lenovo&idMunicipio=999999")).isEmpty();
    assertThat(publicas(b)).containsExactly("Lenovo", "HP", "Dell", "Asus", "Acer");
  }

  @Test
  void unaEtiquetaSinContenidoNoDevuelveElCatalogoEntero() {
    publicable();
    publicarCon("Servicio", "Lenovo");

    assertThat(nombres("etiqueta=%23")).isEmpty();
    assertThat(nombres("etiqueta=%23+%23&texto=servicio")).isEmpty();
    assertThat(nombres("etiqueta=")).containsExactly("Servicio");
    assertThat(nombres("texto=%23")).isEmpty();
  }

  @Test
  void unServicioConDosGrafiasDelMismoGrupoApareceUnaSolaVez() {
    publicable();
    publicarCon("Maquillista", "ZZ bodas", "ZZ boda");
    declararEquivalentes("zz boda", "zz bodas");

    assertThat(coincidencias("etiqueta=zz+boda")).containsExactly("Maquillista=ZZ bodas");
    assertThat(coincidencias("texto=zz+boda")).containsExactly("Maquillista=ZZ bodas");
  }

  @Test
  void unServicioQueDejaDeSerPublicoDesapareceDeLaBusquedaPorEtiqueta() {
    publicable();
    long id = publicarCon("Servicio", "Lenovo");
    assertThat(porEtiqueta("Lenovo")).containsExactly("Servicio");

    desactivar(id);
    assertThat(porEtiqueta("Lenovo")).isEmpty();
    activar(id);
    dejarDisponible("NO_DISPONIBLE");
    assertThat(porEtiqueta("Lenovo")).isEmpty();
    dejarDisponible("DISPONIBLE");
    assertThat(porEtiqueta("Lenovo")).containsExactly("Servicio");
    restringirCuenta(CORREO);
    assertThat(porEtiqueta("Lenovo")).isEmpty();
    assertThat(nombres("texto=lenovo")).isEmpty();
  }

  @Test
  void activarYLasTarjetasDelPerfilNoTocanLasEtiquetas() {
    publicable();
    long id = publicarCon("Servicio", "Lenovo", "HP");
    desactivar(id);
    activar(id);

    assertThat(propias(id)).containsExactly("Lenovo", "HP");
    JsonNode tarjeta =
        json(abrirNavegador().get(RUTA_PRESTADORES_PUBLICOS + "/" + idDe(CORREO)))
            .get("servicios")
            .get(0);
    assertThat(tarjeta.get("etiquetaCoincidente").isNull()).isTrue();
    assertThat(tarjeta.has("etiquetas")).isFalse();
  }

  /** Las tarjetas ya consultan por servicio; las etiquetas no deben sumar otra por fila. */
  @Test
  void lasEtiquetasSumanConsultasConstantesAlListadoYALaBusqueda() {
    publicable();
    publicarCon("S0", "Lenovo");
    long extraBusquedaConUno = consultas("?etiqueta=lenovo") - consultas("");
    long propiosConUno = consultasDe(() -> navegador.get(RUTA_SERVICIOS_PROPIOS));

    for (int i = 1; i <= 9; i++) {
      publicarCon("S" + i, "Lenovo", "HP");
    }
    long propiosConDiez = consultasDe(() -> navegador.get(RUTA_SERVICIOS_PROPIOS));

    assertThat(consultas("?etiqueta=lenovo") - consultas("")).isEqualTo(extraBusquedaConUno);
    assertThat(extraBusquedaConUno).isLessThanOrEqualTo(3);
    // Solo las imágenes de cada servicio, como antes de las etiquetas.
    assertThat(propiosConDiez - propiosConUno).isEqualTo(9);
  }

  // --- Apoyos ----------------------------------------------------------------

  private long consultas(String filtros) {
    return consultasDe(() -> abrirNavegador().get(RUTA_SERVICIOS_PUBLICOS + filtros));
  }

  private long consultasDe(Runnable peticion) {
    Statistics estadisticas = fabrica.unwrap(SessionFactory.class).getStatistics();
    estadisticas.setStatisticsEnabled(true);
    estadisticas.clear();
    peticion.run();
    long cantidad = estadisticas.getPrepareStatementCount();
    estadisticas.setStatisticsEnabled(false);
    return cantidad;
  }

  private void publicable() {
    aprobarBasica(administradora(CORREO_ADMIN));
  }

  private Integer fontaneria() {
    return idSubcategoria("Fontanería");
  }

  private static String ruta(long id) {
    return RUTA_SERVICIOS_PROPIOS + "/" + id;
  }

  private long crearCon(String nombre, String... etiquetas) {
    Map<String, Object> cuerpo = solicitudDeServicio(nombre, fontaneria());
    cuerpo.put("etiquetas", List.of(etiquetas));
    HttpResponse<String> respuesta = navegador.post(RUTA_SERVICIOS_PROPIOS, cuerpo);
    assertThat(respuesta.statusCode()).as(respuesta.body()).isEqualTo(HttpStatus.CREATED.value());
    return idDe(respuesta);
  }

  private long publicarCon(String nombre, String... etiquetas) {
    long id = crearCon(nombre, etiquetas);
    assertThat(activar(id).statusCode()).isEqualTo(HttpStatus.OK.value());
    return id;
  }

  private JsonNode editar(long id, List<String> etiquetas) {
    return editar(id, "Editado", etiquetas);
  }

  /** Edita sin cambiar el resto; una lista nula no se envía. */
  private JsonNode editar(long id, String nombre, List<String> etiquetas) {
    Map<String, Object> cuerpo = solicitudDeServicio(nombre, fontaneria());
    if (etiquetas != null) {
      cuerpo.put("etiquetas", etiquetas);
    }
    HttpResponse<String> respuesta = navegador.put(ruta(id), cuerpo);
    assertThat(respuesta.statusCode()).as(respuesta.body()).isEqualTo(HttpStatus.OK.value());
    return json(respuesta);
  }

  private List<String> propias(long id) {
    List<String> textos = new ArrayList<>();
    json(navegador.get(ruta(id)))
        .get("etiquetas")
        .forEach(etiqueta -> textos.add(etiqueta.get("texto").asString()));
    return textos;
  }

  private List<String> publicas(long id) {
    List<String> textos = new ArrayList<>();
    json(abrirNavegador().get(RUTA_SERVICIOS_PUBLICOS + "/" + id))
        .get("etiquetas")
        .forEach(etiqueta -> textos.add(etiqueta.asString()));
    return textos;
  }

  private List<String> coincidencias(String consulta) {
    List<String> resultados = new ArrayList<>();
    json(abrirNavegador().get(RUTA_SERVICIOS_PUBLICOS + "?" + consulta))
        .forEach(
            servicio -> {
              JsonNode etiqueta = servicio.get("etiquetaCoincidente");
              resultados.add(
                  servicio.get("nombre").asString()
                      + "="
                      + (etiqueta.isNull() ? "null" : etiqueta.asString()));
            });
    return resultados;
  }

  private List<String> nombres(String consulta) {
    return coincidencias(consulta).stream()
        .map(resultado -> resultado.substring(0, resultado.lastIndexOf('=')))
        .toList();
  }

  private List<String> porEtiqueta(String etiqueta) {
    return nombres("etiqueta=" + URLEncoder.encode(etiqueta, StandardCharsets.UTF_8));
  }

  private void declararEquivalentes(String clave, String canonica) {
    jdbc.update(
        "INSERT INTO etiqueta_conocida (clave, nombre, inicial) VALUES (?, ?, FALSE)"
            + " ON CONFLICT DO NOTHING",
        canonica,
        canonica);
    jdbc.update(
        "INSERT INTO equivalencia_etiqueta (clave, clave_canonica) VALUES (?, ?)", clave, canonica);
  }

  private Integer filas(long id) {
    return idsDeFilas(id).size();
  }

  private List<Long> idsDeFilas(long id) {
    return jdbc.queryForList(
        "SELECT id_etiqueta_servicio_publicado FROM etiqueta_servicio_publicado"
            + " WHERE id_servicio_publicado = ? ORDER BY posicion",
        Long.class,
        id);
  }

  private List<String> textosEnBase(long id) {
    return jdbc.queryForList(
        "SELECT texto FROM etiqueta_servicio_publicado WHERE id_servicio_publicado = ?"
            + " ORDER BY posicion",
        String.class,
        id);
  }

  private Object fechaDe(long id) {
    return jdbc.queryForObject(
        "SELECT fecha_actualizacion::text FROM servicio_publicado WHERE id_servicio_publicado = ?",
        String.class,
        id);
  }

  private void comprobarError(HttpResponse<String> respuesta, String mensaje) {
    assertThat(respuesta.statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value());
    assertThat(codigoDeError(respuesta)).isEqualTo("VALIDACION");
    JsonNode error = json(respuesta).get("errores").get(0);
    assertThat(error.get("campo").asString()).isEqualTo("etiquetas");
    assertThat(error.get("mensaje").asString()).isEqualTo(mensaje);
  }
}
