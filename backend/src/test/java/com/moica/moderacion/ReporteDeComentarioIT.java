package com.moica.moderacion;

import static org.assertj.core.api.Assertions.assertThat;

import com.moica.NavegadorDePrueba;
import com.moica.calificacion.EscenarioDeComentarios;
import java.net.http.HttpResponse;
import java.util.List;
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
}
