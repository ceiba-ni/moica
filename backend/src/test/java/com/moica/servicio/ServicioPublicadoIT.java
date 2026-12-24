package com.moica.servicio;

import static org.assertj.core.api.Assertions.assertThat;

import com.moica.NavegadorDePrueba;
import java.math.BigDecimal;
import java.net.http.HttpResponse;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/**
 * Gestión propia de servicios: preparación, edición, activación y propiedad.
 *
 * <p>Un perfil sin verificar puede preparar un servicio inactivo. Activar exige cuenta activa,
 * prestador disponible y al menos verificación básica. Un recurso ajeno responde 404.
 */
class ServicioPublicadoIT extends EscenarioDeServicio {

  @Test
  void unPerfilSinVerificarPreparaUnServicioInactivo() {
    HttpResponse<String> respuesta = crearServicio("Destape de cañería");

    JsonNode cuerpo = json(respuesta);
    assertThat(cuerpo.get("nombre").asString()).isEqualTo("Destape de cañería");
    assertThat(cuerpo.get("estado").asString()).isEqualTo("INACTIVO");
    assertThat(cuerpo.get("precioReferencia").isNull()).isTrue();
    assertThat(cuerpo.get("nombreCategoria").asString()).isEqualTo("Construcción y reparaciones");
    assertThat(cuerpo.get("nombreSubcategoria").asString()).isEqualTo("Fontanería");
    assertThat(estadoEnBase(cuerpo.get("idServicioPublicado").asLong())).isEqualTo("INACTIVO");
  }

  @Test
  void listaSoloLosServiciosPropios() {
    crearServicio("Propio");

    NavegadorDePrueba otra = abrirNavegador();
    registrar(otra, CORREO_OTRA_PERSONA, CLAVE);
    iniciarSesion(otra, CORREO_OTRA_PERSONA, CLAVE);
    otra.post("/api/prestador/perfil", solicitudDePerfil());
    otra.post(RUTA_SERVICIOS_PROPIOS, solicitudDeServicio("Ajeno", idSubcategoria("Electricidad")));

    JsonNode propios = json(navegador.get(RUTA_SERVICIOS_PROPIOS));
    assertThat(propios).hasSize(1);
    assertThat(propios.get(0).get("nombre").asString()).isEqualTo("Propio");
  }

  @Test
  void editaNombreDescripcionSubcategoriaYPrecio() {
    long id = idDe(crearServicio("Original"));

    HttpResponse<String> respuesta =
        navegador.put(
            RUTA_SERVICIOS_PROPIOS + "/" + id,
            solicitudDeServicioConPrecio("Corregido", idSubcategoria("Electricidad"), "450.00"));

    assertThat(respuesta.statusCode()).isEqualTo(HttpStatus.OK.value());
    JsonNode cuerpo = json(respuesta);
    assertThat(cuerpo.get("nombre").asString()).isEqualTo("Corregido");
    assertThat(cuerpo.get("nombreSubcategoria").asString()).isEqualTo("Electricidad");
    assertThat(cuerpo.get("precioReferencia").decimalValue()).isEqualByComparingTo("450.00");
    assertThat(cuerpo.get("estado").asString()).isEqualTo("INACTIVO");
  }

  @Test
  void rechazaUnaSubcategoriaInexistente() {
    HttpResponse<String> respuesta =
        navegador.post(RUTA_SERVICIOS_PROPIOS, solicitudDeServicio("X", 999999));

    assertThat(respuesta.statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value());
    assertThat(codigoDeError(respuesta)).isEqualTo("SUBCATEGORIA_NO_DISPONIBLE");
  }

  @Test
  void anadeCambiaYRetiraLaCategoriaSecundaria() {
    Short eventos = idCategoria("Eventos");
    Map<String, Object> solicitud = solicitudDeServicio("Bodas", idSubcategoria("Fontanería"));
    solicitud.put("idCategoriaSecundaria", eventos);

    JsonNode creado = json(navegador.post(RUTA_SERVICIOS_PROPIOS, solicitud));
    String ruta = RUTA_SERVICIOS_PROPIOS + "/" + creado.get("idServicioPublicado").asLong();
    assertThat(creado.get("nombreCategoriaSecundaria").asString()).isEqualTo("Eventos");

    solicitud.put("idCategoriaSecundaria", idCategoria("Mascotas"));
    assertThat(json(navegador.put(ruta, solicitud)).get("nombreCategoriaSecundaria").asString())
        .isEqualTo("Mascotas");

    solicitud.remove("idCategoriaSecundaria");
    assertThat(json(navegador.put(ruta, solicitud)).get("idCategoriaSecundaria").isNull()).isTrue();
  }

  @Test
  void rechazaUnaSecundariaRepetidaOInexistenteSinCambiarElServicio() {
    long id = idDe(crearServicio("Original"));
    Map<String, Object> solicitud = solicitudDeServicio("Otro", idSubcategoria("Electricidad"));

    solicitud.put("idCategoriaSecundaria", idCategoria("Construcción y reparaciones"));
    HttpResponse<String> repetida = navegador.put(RUTA_SERVICIOS_PROPIOS + "/" + id, solicitud);
    assertThat(repetida.statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value());
    assertThat(codigoDeError(repetida)).isEqualTo("CATEGORIA_SECUNDARIA_REPETIDA");

    solicitud.put("idCategoriaSecundaria", 9999);
    HttpResponse<String> inexistente = navegador.post(RUTA_SERVICIOS_PROPIOS, solicitud);
    assertThat(inexistente.statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value());
    assertThat(codigoDeError(inexistente)).isEqualTo("CATEGORIA_SECUNDARIA_NO_DISPONIBLE");

    JsonNode propios = json(navegador.get(RUTA_SERVICIOS_PROPIOS));
    assertThat(propios).hasSize(1);
    assertThat(propios.get(0).get("nombre").asString()).isEqualTo("Original");
  }

  @Test
  void elPrecioCambiaDeModalidadYUnidadSinArrastrarDatosDeLaAnterior() {
    aprobarBasica(administradora(CORREO_ADMIN));
    Map<String, Object> cuerpo = solicitudDeServicioConPrecio("Visita", plomeria(), "500");
    long id = idDe(navegador.post(RUTA_SERVICIOS_PROPIOS, cuerpo));
    assertThat(activar(id).statusCode()).isEqualTo(HttpStatus.OK.value());
    comprobarPrecio(id, "500", "FIJO", "TRABAJO", null, false);

    editarPrecio(id, "499.99", "DESDE", "HORA", null, true);
    comprobarPrecio(id, "499.99", "DESDE", "HORA", null, true);

    editarPrecio(id, "900", "DESDE", "OTRA", "  persona\u00a0 adulta \n", false);
    comprobarPrecio(id, "900", "DESDE", "OTRA", "persona adulta", false);

    editarPrecio(id, null, "A_CONVENIR", null, null, null);
    comprobarPrecio(id, null, "A_CONVENIR", null, null, true);

    editarPrecio(id, "500", "FIJO", "TRABAJO", null, null);
    comprobarPrecio(id, "500", "FIJO", "TRABAJO", null, false);
    assertThat(estadoEnBase(id)).isEqualTo("ACTIVO");
  }

  @Test
  void guardaLosExtremosDelImporteSinRedondear() {
    for (String importe : new String[] {"0.01", "499.99", "9999999999.99"}) {
      long id =
          idDe(
              navegador.post(
                  RUTA_SERVICIOS_PROPIOS,
                  solicitudDeServicioConPrecio("Extremo", plomeria(), importe)));
      assertThat(
              jdbc.queryForObject(
                  "SELECT precio_referencia::text FROM servicio_publicado"
                      + " WHERE id_servicio_publicado = ?",
                  String.class,
                  id))
          .isEqualTo(importe);
    }
  }

  @ParameterizedTest
  @ValueSource(strings = {"0", "-1", "0.001", "499.995", "10000000000", "9999999999.999"})
  void rechazaUnImporteFueraDeRangoOConMasDeDosDecimales(String importe) {
    HttpResponse<String> respuesta =
        navegador.post(
            RUTA_SERVICIOS_PROPIOS, solicitudDeServicioConPrecio("X", plomeria(), importe));

    comprobarErrorEn(respuesta, "precioReferencia");
    assertThat(json(navegador.get(RUTA_SERVICIOS_PROPIOS))).isEmpty();
  }

  @Test
  void rechazaUnaMonedaUnaModalidadOUnaUnidadDesconocidas() {
    for (var invalido :
        Map.of("moneda", "USD", "modalidadPrecio", "SUBASTA", "unidadPrecio", "SEMANA")
            .entrySet()) {
      Map<String, Object> cuerpo = solicitudDeServicioConPrecio("X", plomeria(), "500");
      cuerpo.put(invalido.getKey(), invalido.getValue());

      assertThat(navegador.post(RUTA_SERVICIOS_PROPIOS, cuerpo).statusCode())
          .isEqualTo(HttpStatus.BAD_REQUEST.value());
    }
    assertThat(json(navegador.get(RUTA_SERVICIOS_PROPIOS))).isEmpty();
  }

  /** Jackson leería {@code 0} como el primer valor de un enum y {@code 2} como verdadero. */
  @Test
  void rechazaUnTipoContradictorioEnCadaDatoDelPrecioSinCambiarNada() {
    Map<String, Object> valido = solicitudDeServicioConPrecio("Vigente", plomeria(), "500");
    valido.put("unidadPrecio", "OTRA");
    valido.put("unidadPersonalizada", "persona");
    long id = idDe(navegador.post(RUTA_SERVICIOS_PROPIOS, valido));
    String antes = filaDe(id);

    Map<String, List<Object>> contradictorios =
        Map.of(
            "moneda", List.of(0, 1, "0", "", "nio", true, List.of("NIO"), Map.of()),
            "modalidadPrecio", List.of(0, 1, "0", "", "fijo", false, List.of("FIJO"), Map.of()),
            "unidadPrecio", List.of(0, 5, "5", "", "hora", true, List.of("OTRA"), Map.of()),
            "unidadPersonalizada", List.of(5, 1.5, true, List.of("persona"), Map.of()),
            "precioNegociable", List.of(0, 1, 2, 1.0, "true", "false", "", List.of(true), Map.of()),
            "precioReferencia", List.of(true, "abc", List.of(600), Map.of()));
    contradictorios.forEach(
        (campo, valores) -> {
          for (Object valor : valores) {
            Map<String, Object> cuerpo = new HashMap<>(valido);
            cuerpo.put("nombre", "Otro nombre");
            cuerpo.put(campo, valor);
            for (HttpResponse<String> respuesta :
                List.of(
                    navegador.post(RUTA_SERVICIOS_PROPIOS, cuerpo),
                    navegador.put(rutaDe(id), cuerpo))) {
              assertThat(respuesta.statusCode())
                  .as("%s = %s", campo, valor)
                  .isEqualTo(HttpStatus.BAD_REQUEST.value());
              assertThat(codigoDeError(respuesta)).isEqualTo("SOLICITUD_INVALIDA");
            }
          }
        });

    assertThat(filaDe(id)).isEqualTo(antes);
    assertThat(json(navegador.get(RUTA_SERVICIOS_PROPIOS))).hasSize(1);
  }

  @Test
  void omitirONulificarUnDatoOpcionalSigueSiendoValido() {
    Map<String, Object> cuerpo = solicitudDeServicioConPrecio("Mínimo", plomeria(), "500");
    long id = idDe(navegador.post(RUTA_SERVICIOS_PROPIOS, cuerpo));
    comprobarPrecioPropio(id, "500", "FIJO", "TRABAJO", null, false);

    for (String campo : List.of("moneda", "unidadPersonalizada", "precioNegociable")) {
      cuerpo.put(campo, null);
    }
    assertThat(navegador.put(rutaDe(id), cuerpo).statusCode()).isEqualTo(HttpStatus.OK.value());
    comprobarPrecioPropio(id, "500", "FIJO", "TRABAJO", null, false);

    // Un cliente anterior a V32 envía solo el importe, y pudo enviarlo como texto.
    Map<String, Object> anterior = solicitudDeServicio("Renombrado", plomeria());
    for (Object importe : List.of(500, "500.00")) {
      anterior.put("precioReferencia", importe);
      assertThat(navegador.put(rutaDe(id), anterior).statusCode()).isEqualTo(HttpStatus.OK.value());
      comprobarPrecioPropio(id, "500", "FIJO", "TRABAJO", null, false);
    }
  }

  @Test
  void otraUnidadNoRepiteUnaDeLaListaPeroUnaFilaAnteriorSeSigueLeyendo() {
    Map<String, Object> cuerpo = solicitudDeServicioConPrecio("X", plomeria(), "499.99");
    cuerpo.put("unidadPrecio", "OTRA");
    for (String nombre : List.of("trabajo", " TRABAJO ", "por trabajo", "Horas", "dia", "m²")) {
      cuerpo.put("unidadPersonalizada", nombre);
      comprobarErrorEn(navegador.post(RUTA_SERVICIOS_PROPIOS, cuerpo), "unidadPersonalizada");
    }
    cuerpo.put("unidadPersonalizada", "persona");
    long id = idDe(navegador.post(RUTA_SERVICIOS_PROPIOS, cuerpo));

    jdbc.update(
        "UPDATE servicio_publicado SET unidad_personalizada = 'trabajo'"
            + " WHERE id_servicio_publicado = ?",
        id);
    comprobarPrecioPropio(id, "499.99", "FIJO", "OTRA", "trabajo", false);
    Map<String, Object> soloNombre = solicitudDeServicio("Renombrado", plomeria());
    soloNombre.put("precioReferencia", new BigDecimal("499.99"));
    assertThat(navegador.put(rutaDe(id), soloNombre).statusCode()).isEqualTo(HttpStatus.OK.value());
    comprobarPrecioPropio(id, "499.99", "FIJO", "OTRA", "trabajo", false);
  }

  @Test
  void laUnidadPersonalizadaExigeUnNombreVisibleDeHastaTreintaCaracteres() {
    Map<String, Object> cuerpo = solicitudDeServicioConPrecio("X", plomeria(), "500");
    cuerpo.put("unidadPrecio", "OTRA");
    for (String vacia : new String[] {null, "", "   ", "\u00a0\u200b", "a".repeat(31)}) {
      cuerpo.put("unidadPersonalizada", vacia);
      comprobarErrorEn(navegador.post(RUTA_SERVICIOS_PROPIOS, cuerpo), "unidadPersonalizada");
    }
    cuerpo.put("unidadPersonalizada", "a".repeat(30));
    assertThat(navegador.post(RUTA_SERVICIOS_PROPIOS, cuerpo).statusCode())
        .isEqualTo(HttpStatus.CREATED.value());
  }

  /**
   * Una fila anterior a {@code V32} se lee como referencia. Se puede corregir el resto del servicio
   * sin decidir nada, pero cambiar el importe obliga a decir qué significa.
   */
  @Test
  void unImporteAnteriorSeConservaComoReferenciaHastaQueSuDuenoLoDefine() {
    long id = idDe(crearServicio("Anterior"));
    jdbc.update(
        "UPDATE servicio_publicado SET precio_referencia = 500 WHERE id_servicio_publicado = ?",
        id);
    comprobarPrecioPropio(id, "500", "REFERENCIA", null, null, null);

    Map<String, Object> cuerpo = solicitudDeServicio("Renombrado", plomeria());
    cuerpo.put("precioReferencia", 500);
    cuerpo.put("modalidadPrecio", "REFERENCIA");
    assertThat(navegador.put(rutaDe(id), cuerpo).statusCode()).isEqualTo(HttpStatus.OK.value());
    comprobarPrecioPropio(id, "500", "REFERENCIA", null, null, null);

    cuerpo.put("precioReferencia", 600);
    comprobarErrorEn(navegador.put(rutaDe(id), cuerpo), "modalidadPrecio");
    comprobarErrorEn(navegador.post(RUTA_SERVICIOS_PROPIOS, cuerpo), "modalidadPrecio");

    editarPrecio(id, "500", "FIJO", "TRABAJO", null, null);
    comprobarPrecioPropio(id, "500", "FIJO", "TRABAJO", null, false);
  }

  /** Un cliente que todavía no conoce la modalidad edita el nombre sin degradar el precio. */
  @Test
  void omitirLaModalidadConservaElPrecioSiElImporteNoCambia() {
    long id =
        idDe(
            navegador.post(
                RUTA_SERVICIOS_PROPIOS, solicitudDeServicioConPrecio("X", plomeria(), "150")));
    editarPrecio(id, "150", "DESDE", "HORA", null, true);

    Map<String, Object> soloImporte = solicitudDeServicio("Otro nombre", plomeria());
    soloImporte.put("precioReferencia", 150);
    assertThat(navegador.put(rutaDe(id), soloImporte).statusCode())
        .isEqualTo(HttpStatus.OK.value());
    comprobarPrecioPropio(id, "150", "DESDE", "HORA", null, true);

    soloImporte.put("precioReferencia", 151);
    comprobarErrorEn(navegador.put(rutaDe(id), soloImporte), "modalidadPrecio");
    comprobarPrecioPropio(id, "150", "DESDE", "HORA", null, true);
  }

  @Test
  void rechazaUnPrecioCeroONegativo() {
    HttpResponse<String> cero =
        navegador.post(
            RUTA_SERVICIOS_PROPIOS,
            solicitudDeServicioConPrecio("Cero", idSubcategoria("Fontanería"), "0"));
    HttpResponse<String> negativo =
        navegador.post(
            RUTA_SERVICIOS_PROPIOS,
            solicitudDeServicioConPrecio("Negativo", idSubcategoria("Fontanería"), "-1"));

    assertThat(cero.statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value());
    assertThat(codigoDeError(cero)).isEqualTo("VALIDACION");
    assertThat(negativo.statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value());
    assertThat(codigoDeError(negativo)).isEqualTo("VALIDACION");
  }

  @Test
  void noActivaSinVerificacionBasica() {
    long id = idDe(crearServicio("Sin verificar"));

    HttpResponse<String> respuesta = activar(id);

    assertThat(respuesta.statusCode()).isEqualTo(HttpStatus.CONFLICT.value());
    assertThat(codigoDeError(respuesta)).isEqualTo("VERIFICACION_BASICA_REQUERIDA");
    assertThat(estadoEnBase(id)).isEqualTo("INACTIVO");
  }

  @Test
  void activaConVerificacionBasicaYPrestadorDisponible() {
    NavegadorDePrueba admin = administradora(CORREO_ADMIN);
    aprobarBasica(admin);
    long id = idDe(crearServicio("Instalación sanitaria"));

    HttpResponse<String> respuesta = activar(id);

    assertThat(respuesta.statusCode()).isEqualTo(HttpStatus.OK.value());
    assertThat(json(respuesta).get("estado").asString()).isEqualTo("ACTIVO");
    assertThat(estadoEnBase(id)).isEqualTo("ACTIVO");
  }

  @Test
  void noActivaSiElPrestadorNoEstaDisponible() {
    NavegadorDePrueba admin = administradora(CORREO_ADMIN);
    aprobarBasica(admin);
    dejarDisponible("NO_DISPONIBLE");
    long id = idDe(crearServicio("No disponible"));

    HttpResponse<String> respuesta = activar(id);

    assertThat(respuesta.statusCode()).isEqualTo(HttpStatus.CONFLICT.value());
    assertThat(codigoDeError(respuesta)).isEqualTo("PRESTADOR_NO_DISPONIBLE");
    assertThat(estadoEnBase(id)).isEqualTo("INACTIVO");
  }

  @Test
  void noActivaConCuentaRestringida() {
    NavegadorDePrueba admin = administradora(CORREO_ADMIN);
    aprobarBasica(admin);
    long id = idDe(crearServicio("Restringido"));
    restringirCuenta(CORREO);

    HttpResponse<String> respuesta = activar(id);

    assertThat(respuesta.statusCode()).isEqualTo(HttpStatus.FORBIDDEN.value());
    assertThat(codigoDeError(respuesta)).isEqualTo("CUENTA_RESTRINGIDA");
    assertThat(estadoEnBase(id)).isEqualTo("INACTIVO");
  }

  @Test
  void desactivaUnServicioActivo() {
    NavegadorDePrueba admin = administradora(CORREO_ADMIN);
    aprobarBasica(admin);
    long id = idDe(crearServicio("Para desactivar"));
    assertThat(activar(id).statusCode()).isEqualTo(HttpStatus.OK.value());

    HttpResponse<String> respuesta = desactivar(id);

    assertThat(respuesta.statusCode()).isEqualTo(HttpStatus.OK.value());
    assertThat(json(respuesta).get("estado").asString()).isEqualTo("INACTIVO");
  }

  @Test
  void unRecursoAjenoResponde404YNo403() {
    long id = idDe(crearServicio("Ajeno"));

    NavegadorDePrueba otra = abrirNavegador();
    registrar(otra, CORREO_OTRA_PERSONA, CLAVE);
    iniciarSesion(otra, CORREO_OTRA_PERSONA, CLAVE);
    otra.post("/api/prestador/perfil", solicitudDePerfil());

    HttpResponse<String> consulta = otra.get(RUTA_SERVICIOS_PROPIOS + "/" + id);
    HttpResponse<String> edicion =
        otra.put(
            RUTA_SERVICIOS_PROPIOS + "/" + id,
            solicitudDeServicioConPrecio("Hack", idSubcategoria("Fontanería"), "1"));
    HttpResponse<String> estado =
        otra.put(RUTA_SERVICIOS_PROPIOS + "/" + id + "/estado", Map.of("estado", "ACTIVO"));

    assertThat(consulta.statusCode()).isEqualTo(HttpStatus.NOT_FOUND.value());
    assertThat(codigoDeError(consulta)).isEqualTo("RECURSO_NO_ENCONTRADO");
    assertThat(edicion.statusCode()).isEqualTo(HttpStatus.NOT_FOUND.value());
    assertThat(estado.statusCode()).isEqualTo(HttpStatus.NOT_FOUND.value());
    assertThat(estadoEnBase(id)).isEqualTo("INACTIVO");
  }

  @Test
  void sinPerfilNoSePuedeCrearUnServicio() {
    NavegadorDePrueba sinPerfil = abrirNavegador();
    registrar(sinPerfil, "sin.perfil@moica.test", CLAVE);
    iniciarSesion(sinPerfil, "sin.perfil@moica.test", CLAVE);

    HttpResponse<String> respuesta =
        sinPerfil.post(
            RUTA_SERVICIOS_PROPIOS, solicitudDeServicio("X", idSubcategoria("Fontanería")));

    assertThat(respuesta.statusCode()).isEqualTo(HttpStatus.NOT_FOUND.value());
    assertThat(codigoDeError(respuesta)).isEqualTo("PERFIL_NO_ENCONTRADO");
  }

  @Test
  void unaCuentaRestringidaConservaLaLecturaYNoPuedeCrear() {
    crearServicio("Ya existía");
    restringirCuenta(CORREO);

    HttpResponse<String> lectura = navegador.get(RUTA_SERVICIOS_PROPIOS);
    HttpResponse<String> creacion =
        navegador.post(
            RUTA_SERVICIOS_PROPIOS, solicitudDeServicio("Nuevo", idSubcategoria("Fontanería")));

    assertThat(lectura.statusCode()).isEqualTo(HttpStatus.OK.value());
    assertThat(json(lectura)).hasSize(1);
    assertThat(creacion.statusCode()).isEqualTo(HttpStatus.FORBIDDEN.value());
    assertThat(codigoDeError(creacion)).isEqualTo("CUENTA_RESTRINGIDA");
  }

  private Integer plomeria() {
    return idSubcategoria("Fontanería");
  }

  private static String rutaDe(long id) {
    return RUTA_SERVICIOS_PROPIOS + "/" + id;
  }

  private void editarPrecio(
      long id,
      String importe,
      String modalidad,
      String unidad,
      String personalizada,
      Boolean negociable) {
    Map<String, Object> cuerpo = solicitudDeServicio("Visita", plomeria());
    cuerpo.put("precioReferencia", importe == null ? null : new BigDecimal(importe));
    cuerpo.put("moneda", "NIO");
    cuerpo.put("modalidadPrecio", modalidad);
    cuerpo.put("unidadPrecio", unidad);
    cuerpo.put("unidadPersonalizada", personalizada);
    cuerpo.put("precioNegociable", negociable);
    assertThat(navegador.put(rutaDe(id), cuerpo).statusCode()).isEqualTo(HttpStatus.OK.value());
  }

  /** El propietario y un visitante, en el detalle y en el listado, leen el mismo precio. */
  private void comprobarPrecio(
      long id,
      String importe,
      String modalidad,
      String unidad,
      String personalizada,
      Boolean negociable) {
    NavegadorDePrueba visitante = abrirNavegador();
    for (JsonNode vista :
        new JsonNode[] {
          json(navegador.get(rutaDe(id))),
          json(visitante.get(RUTA_SERVICIOS_PUBLICOS + "/" + id)),
          json(visitante.get(RUTA_SERVICIOS_PUBLICOS)).get(0)
        }) {
      comprobarCampos(vista, importe, modalidad, unidad, personalizada, negociable);
    }
  }

  private void comprobarPrecioPropio(
      long id,
      String importe,
      String modalidad,
      String unidad,
      String personalizada,
      Boolean negociable) {
    comprobarCampos(
        json(navegador.get(rutaDe(id))), importe, modalidad, unidad, personalizada, negociable);
  }

  private static void comprobarCampos(
      JsonNode vista,
      String importe,
      String modalidad,
      String unidad,
      String personalizada,
      Boolean negociable) {
    if (importe == null) {
      assertThat(vista.get("precioReferencia").isNull()).isTrue();
    } else {
      assertThat(vista.get("precioReferencia").decimalValue()).isEqualByComparingTo(importe);
    }
    assertThat(vista.get("moneda").asString()).isEqualTo("NIO");
    assertThat(vista.get("modalidadPrecio").asString()).isEqualTo(modalidad);
    assertThat(texto(vista.get("unidadPrecio"))).isEqualTo(unidad);
    assertThat(texto(vista.get("unidadPersonalizada"))).isEqualTo(personalizada);
    assertThat(texto(vista.get("precioNegociable")))
        .isEqualTo(negociable == null ? null : negociable.toString());
  }

  private static String texto(JsonNode nodo) {
    return nodo.isNull() ? null : nodo.asString();
  }

  private String filaDe(long id) {
    return jdbc.queryForObject(
        "SELECT s::text FROM servicio_publicado s WHERE id_servicio_publicado = ?",
        String.class,
        id);
  }

  private void comprobarErrorEn(HttpResponse<String> respuesta, String campo) {
    assertThat(respuesta.statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value());
    assertThat(codigoDeError(respuesta)).isEqualTo("VALIDACION");
    assertThat(json(respuesta).get("errores").get(0).get("campo").asString()).isEqualTo(campo);
  }
}
