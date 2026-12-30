package com.moica.moderacion;

import static org.assertj.core.api.Assertions.assertThat;

import com.moica.NavegadorDePrueba;
import com.moica.calificacion.EscenarioDeComentarios;
import java.net.http.HttpResponse;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** Reportar un comentario publicado, revisarlo, retirarlo y volver a mostrarlo. */
class ReporteDeComentarioIT extends EscenarioDeComentarios {

  private static final String TEXTO = "Marcador xilofonia: su número es 0000-0000.";

  private NavegadorDePrueba admin;
  private NavegadorDePrueba tercero;

  @BeforeEach
  void prepararReporte() {
    renombrar(CORREO_CLIENTE, AUTORA);
    admin = administradora(CORREO_ADMIN);
    tercero = cuentaAutenticada(CORREO_TERCERO);
  }

  @Test
  void quienReportaRecibeUnAcuseQueNoDelataAlAutor() {
    long idSolicitud = solicitudComentada(cliente, TEXTO, ANONIMO);

    // El prestador comentado es quien más interés tiene en saber quién fue.
    HttpResponse<String> acuse = reportarComentario(navegador, referenciaDe(idSolicitud));

    assertThat(acuse.statusCode()).isEqualTo(HttpStatus.CREATED.value());
    assertThat(json(acuse).propertyNames())
        .containsExactlyInAnyOrder("idCasoModeracion", "fechaApertura");
    long idCaso = idDeCaso(acuse);
    assertThat(casoEnBase(idCaso).get("id_reportado")).isEqualTo(idDe(CORREO_CLIENTE));
    assertThat(versionActual(idCaso).get("tipo_evento")).isEqualTo("CASO_ABIERTO");
    // Su pantalla de la solicitud no puede cambiar por esto: ahí vería a quién reportó.
    JsonNode reporte = json(leerReporte(navegador, idSolicitud));
    assertThat(reporte.get("casoAbierto").isNull()).isTrue();
    assertThat(reportar(navegador, idSolicitud).statusCode()).isEqualTo(HttpStatus.CREATED.value());
  }

  @Test
  void soloSeReportaLoQueSePuedeLeer() {
    long privado = solicitudComentada(cliente, TEXTO, PRIVADO);
    long publicado = solicitudComentada(cliente, TEXTO, ANONIMO);
    elegir(cliente, publicado, PRIVADO, null);

    String inexistente = reportarComentario(tercero, UUID.randomUUID().toString()).body();
    for (long idSolicitud : List.of(privado, publicado)) {
      HttpResponse<String> respuesta = reportarComentario(tercero, referenciaDe(idSolicitud));
      assertThat(respuesta.statusCode()).isEqualTo(HttpStatus.NOT_FOUND.value());
      assertThat(json(respuesta).get("mensaje"))
          .as("privado e inexistente se responden igual")
          .isEqualTo(mapeador.readTree(inexistente).get("mensaje"));
      assertThat(casosEnBase(idSolicitud)).isZero();
    }
    assertThat(reportarComentario(tercero, "no-es-una-referencia").statusCode())
        .isEqualTo(HttpStatus.BAD_REQUEST.value());
  }

  @Test
  void exigeSesionYNoAdmiteElPropioNiRepetirlo() {
    long idSolicitud = solicitudComentada(cliente, TEXTO, CON_NOMBRE);
    String referencia = referenciaDe(idSolicitud);

    assertThat(reportarComentario(abrirNavegador(), referencia).statusCode())
        .isIn(HttpStatus.UNAUTHORIZED.value(), HttpStatus.FORBIDDEN.value());
    assertThat(codigoDeError(reportarComentario(cliente, referencia)))
        .isEqualTo("COMENTARIO_PROPIO");
    assertThat(reportarComentario(tercero, referencia).statusCode())
        .isEqualTo(HttpStatus.CREATED.value());
    HttpResponse<String> repetido = reportarComentario(tercero, referencia);
    assertThat(repetido.statusCode()).isEqualTo(HttpStatus.CONFLICT.value());
    assertThat(codigoDeError(repetido)).isEqualTo("REPORTE_DUPLICADO");
    assertThat(casosEnBase(idSolicitud)).isEqualTo(1);
    assertThat(cuantosSePublican()).as("reportar no retira nada por sí solo").isEqualTo(1);
  }

  @Test
  void elExpedienteConservaLaAutoriaSinAbrirElTratoPrivado() {
    long idSolicitud = solicitudComentada(cliente, TEXTO, ANONIMO);
    enviarMensaje(cliente, idSolicitud, "Mensaje privado del trato");
    long idCaso = idDeCaso(reportarComentario(tercero, referenciaDe(idSolicitud)));

    JsonNode expediente = json(consultarExpediente(admin, idCaso));

    assertThat(expediente.get("comentario").get("comentario").asString()).isEqualTo(TEXTO);
    assertThat(expediente.get("comentario").get("visibilidad").asString()).isEqualTo(ANONIMO);
    assertThat(expediente.get("caso").get("nombreReportado").asString()).isEqualTo(AUTORA);
    assertThat(expediente.get("caso").get("sobreComentario").asBoolean()).isTrue();
    assertThat(expediente.get("solicitud").isNull()).isTrue();
    HttpResponse<String> mensajes = consultarMensajes(admin, idCaso);
    assertThat(mensajes.statusCode()).isEqualTo(HttpStatus.CONFLICT.value());
    assertThat(codigoDeError(mensajes)).isEqualTo("CASO_SIN_CONVERSACION");
    for (NavegadorDePrueba sinPermiso : List.of(cliente, navegador, tercero, abrirNavegador())) {
      assertThat(consultarExpediente(sinPermiso, idCaso).statusCode())
          .isIn(HttpStatus.UNAUTHORIZED.value(), HttpStatus.FORBIDDEN.value());
      assertThat(decidir(sinPermiso, idCaso, "retiro").statusCode())
          .isIn(HttpStatus.UNAUTHORIZED.value(), HttpStatus.FORBIDDEN.value());
    }
  }

  @Test
  void retirarLoQuitaDelPerfilConservaLasEstrellasYNoSeDeshaceRepublicando() {
    long idSolicitud = solicitudComentada(cliente, TEXTO, ANONIMO);
    String referencia = referenciaDe(idSolicitud);
    long idCaso = casoCerrado(admin, tercero, idSolicitud, "PROCEDENTE");

    HttpResponse<String> retiro = decidir(admin, idCaso, "retiro");

    assertThat(retiro.statusCode()).as(retiro.body()).isEqualTo(HttpStatus.OK.value());
    assertThat(json(retiro).get("comentario").get("idCasoRetiro").asLong()).isEqualTo(idCaso);
    assertThat(versionActual(idCaso).get("tipo_evento")).isEqualTo("COMENTARIO_RETIRADO");
    assertThat(versionesVigentes(idCaso)).isEqualTo(1);
    assertThat(cuantosSePublican()).isZero();
    assertThat(estadoDeCuentaEnBase(CORREO_CLIENTE)).isEqualTo("ACTIVA");
    assertThat(
            json(abrirNavegador().get("/api/prestadores/" + idDe(CORREO)))
                .get("reputacionPrestador")
                .get("cantidad")
                .asInt())
        .isEqualTo(1);
    // Su autora se entera de que está retirado, no de quién lo reportó ni de quién decidió.
    JsonNode propia = json(cliente.get(rutaDeCalificacion(idSolicitud))).get("calificacionEmitida");
    assertThat(propia.get("retiradoPorModeracion").asBoolean()).isTrue();
    assertThat(propia.toString()).doesNotContain("Caso", "Administrador", "eportante");

    elegir(cliente, idSolicitud, PRIVADO, null);
    assertThat(elegir(cliente, idSolicitud, CON_NOMBRE, 2).statusCode())
        .isEqualTo(HttpStatus.OK.value());
    assertThat(cuantosSePublican()).as("republicar no deshace el retiro").isZero();
    assertThat(reportarComentario(navegador, referencia).statusCode())
        .isEqualTo(HttpStatus.NOT_FOUND.value());

    HttpResponse<String> repetido = decidir(admin, idCaso, "retiro");
    assertThat(codigoDeError(repetido)).isEqualTo("COMENTARIO_YA_RETIRADO");

    assertThat(decidir(admin, idCaso, "restauracion").statusCode())
        .isEqualTo(HttpStatus.OK.value());
    assertThat(versionActual(idCaso).get("tipo_evento")).isEqualTo("COMENTARIO_RESTAURADO");
    assertThat(cuantosSePublican()).isEqualTo(1);
    assertThat(codigoDeError(decidir(admin, idCaso, "restauracion")))
        .isEqualTo("COMENTARIO_NO_RETIRADO");
    assertThat(vigenciasSuperpuestas(idCaso)).isZero();
  }

  /**
   * Suspender a quien escribió no reescribe lo publicado: ni le quita el nombre, ni se lo pone a un
   * anónimo, ni mueve el promedio. Solo su elección o un retiro cambian lo que se lee.
   */
  @Test
  void suspenderAlAutorNoCambiaLoQuePublicoNiElPromedio() {
    long firmada = solicitudComentada(cliente, TEXTO, CON_NOMBRE);
    solicitudComentada(cliente, "Marcador anonimo", ANONIMO);
    long idCaso = casoCerrado(admin, tercero, firmada, "PROCEDENTE");
    String antes = comentariosVistosPor(abrirNavegador()).body();
    JsonNode promedio = reputacionPublica();
    assertThat(antes)
        .containsOnlyOnce("\"" + AUTORA + "\"")
        .containsOnlyOnce("\"nombreAutor\":null");
    assertThat(promedio.get("cantidad").asInt()).isEqualTo(2);

    assertThat(
            aplicarMedida(admin, idCaso, medidaDeSuspension(), OffsetDateTime.now().plusDays(7))
                .statusCode())
        .isEqualTo(HttpStatus.OK.value());
    assertThat(estadoDeCuentaEnBase(CORREO_CLIENTE)).isEqualTo("SUSPENDIDA_TEMPORAL");
    assertThat(comentariosVistosPor(abrirNavegador()).body()).isEqualTo(antes);
    assertThat(reputacionPublica()).isEqualTo(promedio);

    assertThat(aplicarMedida(admin, idCaso, medidaPermanente(), null, true).statusCode())
        .isEqualTo(HttpStatus.OK.value());
    assertThat(estadoDeCuentaEnBase(CORREO_CLIENTE)).isEqualTo("SUSPENDIDA_PERMANENTE");
    assertThat(comentariosVistosPor(abrirNavegador()).body()).isEqualTo(antes);
    // Con la cuenta suspendida no hay sesión con la que cambiar la elección.
    assertThat(elegir(cliente, firmada, PRIVADO, null).statusCode())
        .isIn(HttpStatus.UNAUTHORIZED.value(), HttpStatus.FORBIDDEN.value());

    // Moderación sigue pudiendo retirarlo, y volver a mostrarlo con la firma que eligió su autora.
    assertThat(decidir(admin, idCaso, "retiro").statusCode()).isEqualTo(HttpStatus.OK.value());
    assertThat(comentariosVistosPor(abrirNavegador()).body())
        .contains("Marcador anonimo")
        .doesNotContain(AUTORA, TEXTO);
    assertThat(reputacionPublica()).isEqualTo(promedio);
    assertThat(decidir(admin, idCaso, "restauracion").statusCode())
        .isEqualTo(HttpStatus.OK.value());
    assertThat(comentariosVistosPor(abrirNavegador()).body())
        .containsOnlyOnce("\"" + AUTORA + "\"");

    String restaurado = comentariosVistosPor(abrirNavegador()).body();
    assertThat(revocarMedida(admin, idCaso).statusCode()).isEqualTo(HttpStatus.OK.value());
    assertThat(estadoDeCuentaEnBase(CORREO_CLIENTE)).isEqualTo("ACTIVA");
    assertThat(comentariosVistosPor(abrirNavegador()).body()).isEqualTo(restaurado);

    // Al recuperar la cuenta, vuelve a decidir ella.
    iniciarSesion(cliente, CORREO_CLIENTE, CLAVE);
    assertThat(elegir(cliente, firmada, PRIVADO, null).statusCode())
        .isEqualTo(HttpStatus.OK.value());
    assertThat(comentariosVistosPor(abrirNavegador()).body()).doesNotContain(AUTORA, TEXTO);
    assertThat(reputacionPublica()).isEqualTo(promedio);
  }

  private JsonNode reputacionPublica() {
    return json(abrirNavegador().get("/api/prestadores/" + idDe(CORREO)))
        .get("reputacionPrestador");
  }

  @Test
  void restaurarNoPublicaLoQueSuAutorHizoPrivado() {
    long idSolicitud = solicitudComentada(cliente, TEXTO, ANONIMO);
    long idCaso = casoCerrado(admin, tercero, idSolicitud, "PROCEDENTE");
    decidir(admin, idCaso, "retiro");
    elegir(cliente, idSolicitud, PRIVADO, null);

    assertThat(decidir(admin, idCaso, "restauracion").statusCode())
        .isEqualTo(HttpStatus.OK.value());

    assertThat(cuantosSePublican()).isZero();
  }

  @Test
  void soloRetiraElResponsableDesdeUnCasoProcedenteDeUnComentario() {
    long idSolicitud = solicitudComentada(cliente, TEXTO, ANONIMO);
    long desestimado = casoCerrado(admin, tercero, idSolicitud, "DESESTIMADO");
    long abierto = idDeCaso(reportarComentario(navegador, referenciaDe(idSolicitud)));
    NavegadorDePrueba otra = administradora(CORREO_OTRO_ADMIN);

    assertThat(codigoDeError(decidir(admin, desestimado, "retiro")))
        .isEqualTo("RETIRO_NO_APLICABLE");
    assertThat(codigoDeError(decidir(admin, abierto, "retiro"))).isEqualTo("CASO_SIN_RESPONSABLE");
    assertThat(codigoDeError(decidir(otra, desestimado, "retiro")))
        .isEqualTo("CASO_DE_OTRO_ADMINISTRADOR");

    long deSolicitud = casoEnRevisionDe(admin, CORREO_ADMIN);
    assertThat(cerrar(admin, deSolicitud, "PROCEDENTE").statusCode())
        .isEqualTo(HttpStatus.OK.value());
    assertThat(codigoDeError(decidir(admin, deSolicitud, "retiro")))
        .isEqualTo("CASO_SIN_COMENTARIO");
    assertThat(cuantosSePublican()).isEqualTo(1);
  }

  /** El área administrativa no puede ser la forma de averiguar quién escribió un anónimo. */
  @Test
  void quienEsParteDelCasoNoLoVeAunqueAdministre() {
    long idSolicitud = solicitudComentada(cliente, TEXTO, ANONIMO);
    long idCaso = idDeCaso(reportarComentario(tercero, referenciaDe(idSolicitud)));

    for (String correo : List.of(CORREO, CORREO_CLIENTE, CORREO_TERCERO)) {
      darRolAdministrativo(correo);
      NavegadorDePrueba parte = abrirNavegador();
      iniciarSesion(parte, correo, CLAVE);
      activarSegundoFactor(parte);

      assertThat(idsDeLaBandeja(consultarBandeja(parte))).as(correo).doesNotContain(idCaso);
      HttpResponse<String> expediente = consultarExpediente(parte, idCaso);
      assertThat(expediente.statusCode()).as(correo).isEqualTo(HttpStatus.FORBIDDEN.value());
      assertThat(codigoDeError(expediente)).isEqualTo("CASO_PROPIO");
      assertThat(expediente.body()).doesNotContain(AUTORA);
      assertThat(asignar(parte, idCaso, idDe(CORREO_ADMIN)).statusCode())
          .isEqualTo(HttpStatus.FORBIDDEN.value());
      assertThat(asignar(admin, idCaso, idDe(correo)).statusCode())
          .isEqualTo(HttpStatus.BAD_REQUEST.value());
    }
    assertThat(idsDeLaBandeja(consultarBandeja(admin))).contains(idCaso);
  }

  /** El reporte de otra persona sobre lo mismo diría igual de bien quién lo escribió. */
  @Test
  void quienReportoUnComentarioNoVeNingunExpedienteSobreEl() {
    long idSolicitud = solicitudComentada(cliente, TEXTO, ANONIMO);
    long propio = idDeCaso(reportarComentario(tercero, referenciaDe(idSolicitud)));
    long ajeno = idDeCaso(reportarComentario(navegador, referenciaDe(idSolicitud)));
    long sobreOtro =
        idDeCaso(
            reportarComentario(
                navegador, referenciaDe(solicitudComentada(cliente, "Otro.", ANONIMO))));
    darRolAdministrativo(CORREO_TERCERO);
    assertThat(consultarExpediente(tercero, ajeno).statusCode())
        .as("sin segundo factor no administra")
        .isEqualTo(HttpStatus.FORBIDDEN.value());
    NavegadorDePrueba parte = abrirNavegador();
    iniciarSesion(parte, CORREO_TERCERO, CLAVE);
    activarSegundoFactor(parte);

    assertThat(idsDeLaBandeja(consultarBandeja(parte)))
        .contains(sobreOtro)
        .doesNotContain(propio, ajeno);
    for (long idCaso : List.of(propio, ajeno)) {
      HttpResponse<String> expediente = consultarExpediente(parte, idCaso);
      assertThat(codigoDeError(expediente)).isEqualTo("CASO_PROPIO");
      assertThat(expediente.body()).doesNotContain(AUTORA);
      assertThat(codigoDeError(asignar(parte, idCaso, idDe(CORREO_TERCERO))))
          .isEqualTo("CASO_PROPIO");
      assertThat(codigoDeError(asignar(admin, idCaso, idDe(CORREO_TERCERO))))
          .isEqualTo("ADMINISTRADOR_NO_VALIDO");
    }
    // Quien no reportó lleva los dos, cada uno con su reportante.
    assertThat(idsDeLaBandeja(consultarBandeja(admin))).contains(propio, ajeno, sobreOtro);
    assertThat(casoEnBase(propio).get("id_reportante")).isEqualTo(idDe(CORREO_TERCERO));
    assertThat(casoEnBase(ajeno).get("id_reportante")).isEqualTo(idDe(CORREO));
  }

  /** Tener el caso asignado no exime: desde que reporta, ninguna decisión suya vale. */
  @Test
  void quienReportaDespuesDeTenerElCasoDejaDeDecidirYOtraPersonaLoRecibe() {
    long idSolicitud = solicitudComentada(cliente, TEXTO, ANONIMO);
    long idCaso = casoCerrado(admin, tercero, idSolicitud, "PROCEDENTE");
    long enRevision = idDeCaso(reportarComentario(navegador, referenciaDe(idSolicitud)));
    asignar(admin, enRevision, idDe(CORREO_ADMIN));
    iniciarRevision(admin, enRevision);
    int versiones = jdbc.queryForList("SELECT 1 FROM historial_caso").size();
    NavegadorDePrueba otra = administradora(CORREO_OTRO_ADMIN);
    assertThat(codigoDeError(asignar(otra, idCaso, idDe(CORREO_OTRO_ADMIN))))
        .as("cerrado y sin conflicto conserva a quien lo firmó")
        .isEqualTo("TRANSICION_NO_PERMITIDA");

    assertThat(reportarComentario(admin, referenciaDe(idSolicitud)).statusCode())
        .isEqualTo(HttpStatus.CREATED.value());

    short medida = medidaDeAdvertencia();
    List<HttpResponse<String>> intentos =
        List.of(
            consultarExpediente(admin, idCaso),
            cerrar(admin, enRevision, "DESESTIMADO"),
            decidir(admin, idCaso, "retiro"),
            decidir(admin, idCaso, "restauracion"),
            aplicarMedida(admin, idCaso, medida, null),
            revocarMedida(admin, idCaso),
            registrarApelacion(admin, idCaso),
            resolverApelacion(admin, idCaso, true),
            reabrir(admin, idCaso));
    for (HttpResponse<String> intento : intentos) {
      assertThat(intento.statusCode()).as(intento.uri() + intento.body()).isEqualTo(403);
      assertThat(codigoDeError(intento)).isEqualTo("CASO_PROPIO");
      assertThat(intento.body()).doesNotContain(AUTORA);
    }
    assertThat(idsDeLaBandeja(consultarBandeja(admin, "?mios=true"))).isEmpty();
    assertThat(jdbc.queryForList("SELECT 1 FROM historial_caso"))
        .as("solo se sumó la apertura de su reporte")
        .hasSize(versiones + 1);

    // Un caso cerrado también cambia de manos en esta situación: si no, nadie podría terminarlo.
    assertThat(json(consultarExpediente(otra, idCaso)).get("necesitaOtroResponsable").asBoolean())
        .isTrue();
    HttpResponse<String> traspaso = asignar(otra, idCaso, idDe(CORREO_OTRO_ADMIN));
    assertThat(traspaso.statusCode()).as(traspaso.body()).isEqualTo(HttpStatus.OK.value());
    assertThat(json(traspaso).get("necesitaOtroResponsable").asBoolean()).isFalse();
    assertThat(decidir(otra, idCaso, "retiro").statusCode()).isEqualTo(HttpStatus.OK.value());
    assertThat(cuantosSePublican()).isZero();
    assertThat(vigenciasSuperpuestas(idCaso)).isZero();
  }

  /**
   * Quien reportó el comentario sabe el número de su caso: verlo en otro expediente nombraría a la
   * autora. Y si solo a esa persona se le callara, el hueco se lo diría igual.
   */
  @Test
  void otroExpedienteNoDelataElCasoDelComentarioNiPorElNumeroNiPorSuAusencia() {
    long idSolicitud = solicitudComentada(cliente, TEXTO, ANONIMO);
    long delComentario = casoCerrado(admin, tercero, idSolicitud, "PROCEDENTE");
    short medida = medidaDeAdvertencia();
    assertThat(aplicarMedida(admin, delComentario, medida, null).statusCode())
        .isEqualTo(HttpStatus.OK.value());
    long delTrato = idDeCaso(reportar(navegador, idSolicitud));
    darRolAdministrativo(CORREO_TERCERO);
    NavegadorDePrueba parte = abrirNavegador();
    iniciarSesion(parte, CORREO_TERCERO, CLAVE);
    activarSegundoFactor(parte);

    JsonNode expediente = json(consultarExpediente(parte, delTrato));
    assertThat(expediente).isEqualTo(json(consultarExpediente(admin, delTrato)));
    JsonNode vigente = expediente.get("medidaVigente");
    assertThat(vigente.get("esDeEsteCaso").asBoolean()).isFalse();
    assertThat(vigente.get("idCasoModeracion").isNull()).isTrue();

    cerrarComoProcedente(admin, CORREO_ADMIN, delTrato);
    HttpResponse<String> paraLaAjena = aplicarMedida(admin, delTrato, medida, null);
    long otroTrato = idDeCaso(reportar(navegador, solicitudCompletadaPor(cliente)));
    cerrarComoProcedente(parte, CORREO_TERCERO, otroTrato);
    HttpResponse<String> paraLaParte = aplicarMedida(parte, otroTrato, medida, null);
    for (HttpResponse<String> conflicto : List.of(paraLaAjena, paraLaParte)) {
      assertThat(codigoDeError(conflicto)).isEqualTo("MEDIDA_VIGENTE_EXISTENTE");
      assertThat(json(conflicto).get("mensaje")).isEqualTo(json(paraLaAjena).get("mensaje"));
      assertThat(json(conflicto).get("mensaje").asString()).contains("impuesta por otro caso.");
    }

    // Dentro del propio caso del comentario no hay nada que callar: solo lo abre quien es ajena.
    JsonNode propia = json(consultarExpediente(admin, delComentario)).get("medidaVigente");
    assertThat(propia.get("esDeEsteCaso").asBoolean()).isTrue();
    assertThat(propia.get("idCasoModeracion").asLong()).isEqualTo(delComentario);
    assertThat(json(aplicarMedida(admin, delComentario, medida, null)).get("mensaje").asString())
        .contains("impuesta por este mismo caso.");
    assertThat(codigoDeError(consultarExpediente(parte, delComentario))).isEqualTo("CASO_PROPIO");

    HttpResponse<String> sustitucion = aplicarMedida(parte, otroTrato, medida, null, true);
    assertThat(sustitucion.statusCode()).as(sustitucion.body()).isEqualTo(HttpStatus.OK.value());
    JsonNode historial = json(consultarExpediente(parte, otroTrato)).get("historial");
    assertThat(historial.toString())
        .contains("la que sostenía otro caso.")
        .doesNotContain("caso " + delComentario);
    assertThat(json(consultarExpediente(admin, otroTrato)).get("historial")).isEqualTo(historial);
  }

  /** El control: una medida nacida de un trato se cita con su número, también a esa persona. */
  @Test
  void laMedidaNacidaDeUnTratoSeCitaPorSuNumero() {
    long comentada = solicitudComentada(cliente, TEXTO, ANONIMO);
    casoCerrado(admin, tercero, comentada, "PROCEDENTE");
    long primero = idDeCaso(reportar(navegador, comentada));
    long segundo = idDeCaso(reportar(navegador, solicitudCompletadaPor(cliente)));
    short medida = medidaDeAdvertencia();
    cerrarComoProcedente(admin, CORREO_ADMIN, primero);
    assertThat(aplicarMedida(admin, primero, medida, null).statusCode())
        .isEqualTo(HttpStatus.OK.value());
    darRolAdministrativo(CORREO_TERCERO);
    NavegadorDePrueba parte = abrirNavegador();
    iniciarSesion(parte, CORREO_TERCERO, CLAVE);
    activarSegundoFactor(parte);

    for (NavegadorDePrueba quien : List.of(admin, parte)) {
      JsonNode vigente = json(consultarExpediente(quien, segundo)).get("medidaVigente");
      assertThat(vigente.get("idCasoModeracion").asLong()).isEqualTo(primero);
      assertThat(vigente.get("esDeEsteCaso").asBoolean()).isFalse();
    }
    cerrarComoProcedente(parte, CORREO_TERCERO, segundo);
    assertThat(json(aplicarMedida(parte, segundo, medida, null)).get("mensaje").asString())
        .contains("impuesta por el caso " + primero + ".");
    assertThat(json(aplicarMedida(parte, segundo, medida, null, true)).get("historial").toString())
        .contains("la que sostenía el caso " + primero + ".");
  }

  private void cerrarComoProcedente(NavegadorDePrueba quien, String correo, long idCaso) {
    assertThat(asignar(quien, idCaso, idDe(correo)).statusCode()).isEqualTo(HttpStatus.OK.value());
    assertThat(iniciarRevision(quien, idCaso).statusCode()).isEqualTo(HttpStatus.OK.value());
    assertThat(cerrar(quien, idCaso, "PROCEDENTE").statusCode()).isEqualTo(HttpStatus.OK.value());
  }

  /**
   * Una pestaña que se quedó con el formulario de una cuenta, en un navegador donde ya entró otra.
   * La cabecera solo puede impedir: quién actúa lo sigue diciendo la sesión.
   */
  @Test
  void loRedactadoPorUnaCuentaNoSeAtribuyeALaQueEntroDespues() {
    long idSolicitud = solicitudComentada(cliente, TEXTO, ANONIMO);
    String referencia = referenciaDe(idSolicitud);
    registrar(abrirNavegador(), "bruno@moica.test", CLAVE);
    tercero.declarandoCuenta(idDe(CORREO_TERCERO));
    iniciarSesion(tercero, "bruno@moica.test", CLAVE);

    HttpResponse<String> tardio = reportarComentario(tercero, referencia);

    assertThat(tardio.statusCode()).isEqualTo(HttpStatus.CONFLICT.value());
    assertThat(codigoDeError(tardio)).isEqualTo("CUENTA_CAMBIADA");
    assertThat(casosEnBase(idSolicitud)).isZero();
    NavegadorDePrueba sinDeclarar = abrirNavegador();
    iniciarSesion(sinDeclarar, "bruno@moica.test", CLAVE);
    assertThat(
            sinDeclarar
                .post(
                    "/api/comentarios/" + referencia + "/reporte",
                    Map.of("motivo", MOTIVO, "descripcion", DESCRIPCION))
                .statusCode())
        .isEqualTo(HttpStatus.BAD_REQUEST.value());
    assertThat(casosEnBase(idSolicitud)).isZero();

    tercero.declarandoCuenta(idDe("bruno@moica.test"));
    long idCaso = idDeCaso(reportarComentario(tercero, referencia));
    assertThat(casoEnBase(idCaso).get("id_reportante")).isEqualTo(idDe("bruno@moica.test"));
    // La decisión administrativa sigue la misma regla.
    admin.declarandoCuenta(idDe(CORREO_TERCERO));
    for (String accion : List.of("retiro", "restauracion")) {
      assertThat(codigoDeError(decidir(admin, idCaso, accion))).isEqualTo("CUENTA_CAMBIADA");
    }
  }
}
