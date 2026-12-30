package com.moica.calificacion;

import static org.assertj.core.api.Assertions.assertThat;

import com.moica.NavegadorDePrueba;
import java.net.http.HttpResponse;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** Quién lee cada comentario según lo que eligió su autor, por las rutas reales. */
class PrivacidadDeComentariosIT extends EscenarioDeComentarios {

  private static final String TEXTO = "Marcador xilofonia: llegó puntual y dejó todo limpio.";

  @BeforeEach
  void nombrarALaAutora() {
    renombrar(CORREO_CLIENTE, AUTORA);
  }

  @Test
  void conNombreSePublicaSoloLoQueLaPantallaPromete() {
    solicitudComentada(cliente, TEXTO, CON_NOMBRE);

    HttpResponse<String> respuesta = comentariosVistosPor(abrirNavegador());

    assertThat(respuesta.statusCode()).isEqualTo(HttpStatus.OK.value());
    JsonNode comentario = json(respuesta).get("comentarios").get(0);
    // La lista de campos es exacta a propósito: uno nuevo tiene que pasar por aquí.
    assertThat(comentario.propertyNames())
        .containsExactlyInAnyOrder("referencia", "puntuacion", "comentario", "mes", "nombreAutor");
    assertThat(comentario.get("nombreAutor").asString()).isEqualTo(AUTORA);
    assertThat(comentario.get("comentario").asString()).isEqualTo(TEXTO);
    assertThat(comentario.get("puntuacion").asInt()).isEqualTo(4);
    assertThat(comentario.get("mes").asString()).matches("\\d{4}-\\d{2}");
    assertThat(json(respuesta).get("hayMas").asBoolean()).isFalse();
  }

  @Test
  void anonimoOmiteAlAutorEnTodaRespuestaPublicaParaCualquierSesion() {
    long idSolicitud = solicitudComentada(cliente, TEXTO, ANONIMO);

    String visitante = comentariosVistosPor(abrirNavegador()).body();
    assertThat(visitante).contains(TEXTO).contains("\"nombreAutor\":null");
    // La autora, el prestador comentado y una administradora leen lo mismo que nadie: si la
    // respuesta dijera «este es tuyo», una pantalla compartida delataría al autor.
    NavegadorDePrueba admin = administradora("otra.admin@moica.test");
    for (NavegadorDePrueba lector :
        List.of(cliente, navegador, cuentaAutenticada(CORREO_TERCERO), admin)) {
      assertThat(comentariosVistosPor(lector).body()).isEqualTo(visitante);
    }
    for (String cuerpo : respuestasPublicas()) {
      assertThat(cuerpo).doesNotContain(AUTORA).doesNotContain(CORREO_CLIENTE);
    }
    assertThat(visitante)
        .doesNotContain("idCalific", "idSolicitud", "idCliente", "idUsuario", "fechaCreacion");
    assertThat(idSolicitud).isPositive();
  }

  @Test
  void privadoNoSaleEnNingunaRutaPublicaNiEnLasDeLaContraparte() {
    long idSolicitud = solicitudComentada(cliente, TEXTO, PRIVADO);

    assertThat(cuantosSePublican()).isZero();
    for (String cuerpo : respuestasPublicas()) {
      assertThat(cuerpo).doesNotContain("xilofonia");
    }
    for (String ruta :
        List.of(
            RUTA_SOLICITUDES + "/recibidas",
            RUTA_SOLICITUDES + "/" + idSolicitud,
            RUTA_SOLICITUDES + "/" + idSolicitud + "/mensajes",
            RUTA_SOLICITUDES + "/" + idSolicitud + "/caso-moderacion",
            rutaDeCalificacion(idSolicitud),
            "/api/prestador/perfil",
            "/api/prestador/servicios")) {
      HttpResponse<String> respuesta = navegador.get(ruta);
      assertThat(respuesta.statusCode()).as(ruta).isEqualTo(HttpStatus.OK.value());
      assertThat(respuesta.body()).as(ruta).doesNotContain("xilofonia");
    }
    // Su autora sí lo sigue leyendo.
    assertThat(cliente.get(rutaDeCalificacion(idSolicitud)).body()).contains("xilofonia");
  }

  @Test
  void lasEstrellasCuentanIgualConLasTresPrivacidades() {
    for (String privacidad : List.of(PRIVADO, ANONIMO, CON_NOMBRE)) {
      solicitudComentada(cliente, TEXTO, privacidad);
    }

    JsonNode reputacion =
        json(abrirNavegador().get("/api/prestadores/" + idDe(CORREO))).get("reputacionPrestador");
    assertThat(reputacion.get("cantidad").asInt()).isEqualTo(3);
    assertThat(cuantosSePublican()).isEqualTo(2);
  }

  /** Quien califica con la versión anterior de la aplicación no publica nada sin saberlo. */
  @Test
  void omitirLaPrivacidadGuardaElComentarioComoPrivado() {
    long idSolicitud = solicitudCompletadaPor(cliente);

    HttpResponse<String> respuesta = calificar(cliente, idSolicitud, 5, TEXTO, null);

    assertThat(respuesta.statusCode()).isEqualTo(HttpStatus.CREATED.value());
    assertThat(json(respuesta).get("visibilidad").asString()).isEqualTo(PRIVADO);
    assertThat(cuantosSePublican()).isZero();
    assertThat(
            jdbc.queryForObject(
                "SELECT fecha_visibilidad IS NULL FROM calificacion_usuario", Boolean.class))
        .as("nadie eligió nada")
        .isTrue();
  }

  /** Sin saber para quién se escribió, publicar podría ponerlo a nombre de otra cuenta. */
  @Test
  void publicarAlCalificarExigeDecirParaQueCuentaSeEscribio() {
    long idSolicitud = solicitudCompletadaPor(cliente);
    cuentaAutenticada(CORREO_TERCERO);

    for (String privacidad : List.of(CON_NOMBRE, ANONIMO)) {
      Map<String, Object> cuerpo =
          Map.of("puntuacion", 5, "comentario", TEXTO, "visibilidad", privacidad);
      for (String cuenta : new String[] {null, "", "ana", "1.5"}) {
        HttpResponse<String> rechazo =
            cliente.declarandoCuenta(cuenta).post(rutaDeCalificacion(idSolicitud), cuerpo);
        assertThat(rechazo.statusCode()).as("cuenta " + cuenta).isEqualTo(400);
        assertThat(codigoDeError(rechazo)).isEqualTo("SOLICITUD_INVALIDA");
      }
      HttpResponse<String> ajena =
          cliente
              .declarandoCuenta(idDe(CORREO_TERCERO))
              .post(rutaDeCalificacion(idSolicitud), cuerpo);
      assertThat(ajena.statusCode()).isEqualTo(HttpStatus.CONFLICT.value());
      assertThat(codigoDeError(ajena)).isEqualTo("CUENTA_CAMBIADA");
      // La cabecera no identifica a nadie: quien no tiene sesión sigue sin tenerla.
      assertThat(
              abrirNavegador()
                  .declarandoCuenta(idDe(CORREO_CLIENTE))
                  .post(rutaDeCalificacion(idSolicitud), cuerpo)
                  .statusCode())
          .isIn(HttpStatus.UNAUTHORIZED.value(), HttpStatus.FORBIDDEN.value());
    }
    assertThat(jdbc.queryForObject("SELECT count(*) FROM calificacion_usuario", Integer.class))
        .isZero();

    cliente.declarandoCuenta(idDe(CORREO_CLIENTE));
    assertThat(calificar(cliente, idSolicitud, 5, TEXTO, ANONIMO).statusCode())
        .isEqualTo(HttpStatus.CREATED.value());
    assertThat(cuantosSePublican()).isEqualTo(1);

    // Dejarlo privado no publica nada: ahí la cabecera sigue sin hacer falta.
    long privada = solicitudCompletadaPor(cliente);
    HttpResponse<String> sinDeclarar =
        cliente
            .declarandoCuenta((String) null)
            .post(
                rutaDeCalificacion(privada),
                Map.of("puntuacion", 5, "comentario", TEXTO, "visibilidad", PRIVADO));
    assertThat(sinDeclarar.statusCode()).isEqualTo(HttpStatus.CREATED.value());
    assertThat(cuantosSePublican()).isEqualTo(1);
  }

  @Test
  void unaPrivacidadDesconocidaSeRechazaSinGuardarLaCalificacion() {
    long idSolicitud = solicitudCompletadaPor(cliente);

    for (Object valor : List.of("PUBLICO", "publico_anonimo", "", "2", 2, true)) {
      assertThat(calificar(cliente, idSolicitud, 5, TEXTO, valor).statusCode())
          .as("visibilidad " + valor)
          .isEqualTo(HttpStatus.BAD_REQUEST.value());
    }
    assertThat(jdbc.queryForObject("SELECT count(*) FROM calificacion_usuario", Integer.class))
        .isZero();
  }

  @Test
  void noSePublicaUnaCalificacionSinTextoNiLaQueRecibeUnCliente() {
    long idSolicitud = solicitudCompletadaPor(cliente);

    HttpResponse<String> sinTexto = calificar(cliente, idSolicitud, 5, "   ", ANONIMO);
    HttpResponse<String> sobreElCliente = calificar(navegador, idSolicitud, 5, TEXTO, CON_NOMBRE);

    assertThat(sinTexto.statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value());
    assertThat(sobreElCliente.statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value());
    assertThat(calificar(navegador, idSolicitud, 5, TEXTO, PRIVADO).statusCode())
        .isEqualTo(HttpStatus.CREATED.value());
    assertThat(elegir(navegador, idSolicitud, ANONIMO, 1).statusCode())
        .isEqualTo(HttpStatus.BAD_REQUEST.value());
  }

  @Test
  void elAutorCambiaDeIdeaYElListadoLoSigue() {
    long idSolicitud = solicitudComentada(cliente, TEXTO, CON_NOMBRE);

    assertThat(elegir(cliente, idSolicitud, ANONIMO, 1).statusCode())
        .isEqualTo(HttpStatus.OK.value());
    assertThat(comentariosVistosPor(abrirNavegador()).body()).doesNotContain(AUTORA);

    HttpResponse<String> privado = elegir(cliente, idSolicitud, PRIVADO, null);
    assertThat(privado.statusCode()).isEqualTo(HttpStatus.OK.value());
    assertThat(json(privado).get("revisionVisibilidad").asInt()).isEqualTo(3);
    assertThat(cuantosSePublican()).isZero();

    // Repetirlo es lo que hace un reintento: misma respuesta, sin otro cambio.
    assertThat(elegir(cliente, idSolicitud, PRIVADO, null).body()).isEqualTo(privado.body());
  }

  /** El «publicar» que se quedó en la red no deshace el «privado» que se pidió después. */
  @Test
  void publicarConUnaRevisionViejaNoDeshaceUnCambioPosterior() {
    long idSolicitud = solicitudComentada(cliente, TEXTO, CON_NOMBRE);
    elegir(cliente, idSolicitud, PRIVADO, 1);

    HttpResponse<String> tardia = elegir(cliente, idSolicitud, ANONIMO, 1);

    assertThat(tardia.statusCode()).isEqualTo(HttpStatus.CONFLICT.value());
    assertThat(codigoDeError(tardia)).isEqualTo("VISIBILIDAD_DESACTUALIZADA");
    assertThat(elegir(cliente, idSolicitud, ANONIMO, null).statusCode())
        .isEqualTo(HttpStatus.BAD_REQUEST.value());
    assertThat(cuantosSePublican()).isZero();
  }

  /**
   * Quien vio el comentario firmado no puede reconocer por su referencia la versión anónima. La
   * anterior deja de servir, y quien ya lo reportó no puede hacerlo dos veces con la nueva.
   */
  @Test
  void cadaCambioDeExposicionEstrenaReferenciaYLaAnteriorDejaDeServir() {
    long idSolicitud = solicitudComentada(cliente, TEXTO, CON_NOMBRE);
    NavegadorDePrueba tercero = cuentaAutenticada(CORREO_TERCERO);
    List<String> vistas = new ArrayList<>(List.of(referenciaPublicada()));
    assertThat(reportarComentario(tercero, vistas.getFirst()).statusCode())
        .isEqualTo(HttpStatus.CREATED.value());

    elegir(cliente, idSolicitud, ANONIMO, 1);
    vistas.add(referenciaPublicada());
    elegir(cliente, idSolicitud, ANONIMO, 2);
    assertThat(referenciaPublicada()).as("repetir no cambia nada").isEqualTo(vistas.getLast());
    elegir(cliente, idSolicitud, PRIVADO, null);
    elegir(cliente, idSolicitud, ANONIMO, 3);
    vistas.add(referenciaPublicada());

    assertThat(vistas).doesNotHaveDuplicates();
    for (String anterior : vistas.subList(0, 2)) {
      assertThat(reportarComentario(navegador, anterior).statusCode())
          .isEqualTo(HttpStatus.NOT_FOUND.value());
    }
    assertThat(codigoDeError(reportarComentario(tercero, vistas.getLast())))
        .isEqualTo("REPORTE_DUPLICADO");
    assertThat(casosEnBase(idSolicitud)).isEqualTo(1);
  }

  private String referenciaPublicada() {
    return json(comentariosVistosPor(abrirNavegador()))
        .get("comentarios")
        .get(0)
        .get("referencia")
        .asString();
  }

  /** La cookie es de todo el navegador: en otra pestaña pudo entrar la contraparte. */
  @Test
  void loEscritoPorUnaCuentaNoSeGuardaComoDeOtra() {
    long sinCalificar = solicitudCompletadaPor(cliente);
    long comentada = solicitudComentada(cliente, TEXTO, PRIVADO);
    cuentaAutenticada(CORREO_TERCERO);
    cliente.declarandoCuenta(idDe(CORREO_TERCERO));

    HttpResponse<String> calificacion = calificar(cliente, sinCalificar, 1, TEXTO, null);
    HttpResponse<String> cambio = elegir(cliente, comentada, CON_NOMBRE, 1);

    for (HttpResponse<String> rechazo : List.of(calificacion, cambio)) {
      assertThat(rechazo.statusCode()).isEqualTo(HttpStatus.CONFLICT.value());
      assertThat(codigoDeError(rechazo)).isEqualTo("CUENTA_CAMBIADA");
    }
    assertThat(cuantosSePublican()).isZero();
    assertThat(jdbc.queryForObject("SELECT count(*) FROM calificacion_usuario", Integer.class))
        .isEqualTo(1);

    cliente.declarandoCuenta(idDe(CORREO_CLIENTE));
    assertThat(calificar(cliente, sinCalificar, 1, TEXTO, null).statusCode())
        .isEqualTo(HttpStatus.CREATED.value());
    assertThat(elegir(cliente, comentada, CON_NOMBRE, 1).statusCode())
        .isEqualTo(HttpStatus.OK.value());
  }

  @Test
  void soloElAutorCambiaSuComentario() {
    long idSolicitud = solicitudComentada(cliente, TEXTO, PRIVADO);

    // El prestador participa, pero no ha calificado: para él no hay nada que cambiar.
    assertThat(elegir(navegador, idSolicitud, CON_NOMBRE, 1).statusCode())
        .isEqualTo(HttpStatus.NOT_FOUND.value());
    assertThat(elegir(cuentaAutenticada(CORREO_TERCERO), idSolicitud, CON_NOMBRE, 1).statusCode())
        .isEqualTo(HttpStatus.NOT_FOUND.value());
    assertThat(elegir(abrirNavegador(), idSolicitud, CON_NOMBRE, 1).statusCode())
        .isIn(HttpStatus.UNAUTHORIZED.value(), HttpStatus.FORBIDDEN.value());
    assertThat(cuantosSePublican()).isZero();
  }

  @Test
  void unaCuentaRestringidaPuedeRetirarLoSuyoPeroNoPublicar() {
    long idSolicitud = solicitudComentada(cliente, TEXTO, CON_NOMBRE);
    restringirCuenta(CORREO_CLIENTE);

    assertThat(elegir(cliente, idSolicitud, PRIVADO, null).statusCode())
        .isEqualTo(HttpStatus.OK.value());
    HttpResponse<String> publicar = elegir(cliente, idSolicitud, ANONIMO, 2);

    assertThat(publicar.statusCode()).isEqualTo(HttpStatus.FORBIDDEN.value());
    assertThat(codigoDeError(publicar)).isEqualTo("CUENTA_RESTRINGIDA");
    assertThat(cuantosSePublican()).isZero();
  }

  @Test
  void losComentariosDesaparecenConElPerfilDelPrestador() {
    long idSolicitud = solicitudComentada(cliente, TEXTO, CON_NOMBRE);
    suspenderCuenta(CORREO);

    HttpResponse<String> respuesta = comentariosVistosPor(abrirNavegador());

    assertThat(respuesta.statusCode()).isEqualTo(HttpStatus.NOT_FOUND.value());
    assertThat(respuesta.body()).doesNotContain("xilofonia");
    assertThat(
            reportarComentario(cuentaAutenticada(CORREO_TERCERO), referenciaDe(idSolicitud))
                .statusCode())
        .isEqualTo(HttpStatus.NOT_FOUND.value());
  }

  /** Dentro de un mes el orden no puede contar cuál de dos anónimos se escribió antes. */
  @Test
  void ordenaPorMesYPaginaSinRepetirNiPerder() {
    solicitudComentada(cliente, TEXTO, ANONIMO);
    jdbc.update(
        """
        INSERT INTO solicitud_servicio (id_cliente, id_servicio_publicado, id_municipio,
            descripcion_necesidad, indicacion_ubicacion, estado_actual)
        SELECT id_cliente, id_servicio_publicado, id_municipio, 'Otra', 'Otra', 'COMPLETADA'
        FROM solicitud_servicio, generate_series(1, 12)
        """);
    jdbc.update(
        """
        INSERT INTO calificacion_usuario (id_solicitud_servicio, id_calificador, id_calificado,
            rol_calificado, puntuacion, comentario, visibilidad, fecha_visibilidad, fecha_creacion)
        SELECT id_solicitud_servicio, id_cliente, ?, 'PRESTADOR', 5, 'Viejo ' || id_solicitud_servicio,
            'PUBLICO_ANONIMO', now(), now() - interval '2 months'
        FROM solicitud_servicio WHERE descripcion_necesidad = 'Otra'
        """,
        idDe(CORREO));

    JsonNode primera = json(comentariosVistosPor(abrirNavegador()));
    JsonNode segunda = json(abrirNavegador().get(rutaDeComentarios() + "?pagina=1"));

    assertThat(primera.get("comentarios").get(0).get("comentario").asString()).isEqualTo(TEXTO);
    assertThat(primera.get("comentarios")).hasSize(10);
    assertThat(primera.get("hayMas").asBoolean()).isTrue();
    assertThat(segunda.get("comentarios")).hasSize(3);
    assertThat(segunda.get("hayMas").asBoolean()).isFalse();
    List<String> referencias =
        List.of(primera, segunda).stream()
            .flatMap(pagina -> pagina.get("comentarios").valueStream())
            .map(comentario -> comentario.get("referencia").asString())
            .toList();
    assertThat(referencias).doesNotHaveDuplicates().hasSize(13);
    assertThat(referencias.subList(1, 13)).isSorted();
    for (String pagina : List.of("-1", "2147483647", "x")) {
      assertThat(abrirNavegador().get(rutaDeComentarios() + "?pagina=" + pagina).statusCode())
          .as("página " + pagina)
          .isEqualTo(HttpStatus.BAD_REQUEST.value());
    }
  }

  private List<String> respuestasPublicas() {
    return List.of(
            "/api/servicios",
            "/api/servicios?texto=xilofonia",
            "/api/servicios?texto=Zoraida",
            "/api/servicios/" + idServicio,
            "/api/prestadores/" + idDe(CORREO),
            rutaDeComentarios(),
            "/api/catalogos/categorias")
        .stream()
        .map(
            ruta -> {
              HttpResponse<String> respuesta = abrirNavegador().get(ruta);
              assertThat(respuesta.statusCode()).as(ruta).isEqualTo(HttpStatus.OK.value());
              return respuesta.body();
            })
        .toList();
  }
}
