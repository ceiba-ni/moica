package com.moica.constancia;

import static org.assertj.core.api.Assertions.assertThat;

import com.moica.NavegadorDePrueba;
import com.moica.chat.EscenarioDeChat;
import java.net.URLEncoder;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.JsonNode;

/** Qué puede saber cada quien a partir del código impreso en una constancia. */
class ComprobacionDeCodigoIT extends EscenarioDeChat {

  @Test
  void cualquieraCompruebaElCodigoYTodosVenLoMismoSinDatosDelAcuerdo() {
    String codigo = codigo(solicitudAceptada(), 1);
    NavegadorDePrueba tercera = cuentaAutenticada(CORREO_TERCERO);

    JsonNode cuerpo = respuesta(abrirNavegador(), comprobar(codigo));

    assertThat(List.of(tercera, cliente, navegador))
        .allSatisfy(quien -> assertThat(respuesta(quien, comprobar(codigo))).isEqualTo(cuerpo));
    assertThat(cuerpo.propertyNames())
        .containsExactlyInAnyOrder("codigo", "fechaAcuerdo", "hayUnoPosterior");
    assertThat(cuerpo.get("codigo").asString()).isEqualTo(codigo);
    assertThat(cuerpo.get("hayUnoPosterior").asBoolean()).isFalse();
  }

  @Test
  void elCodigoAnteriorSeSigueReconociendoYAvisaQueHayOtroAcuerdo() {
    long id = solicitudAceptada();
    String primero = codigo(id, 1);
    proponerAjuste(navegador, id, ajuste(1, 0, "900.00"));
    assertThat(aCualquiera(primero).get("hayUnoPosterior").asBoolean())
        .as("una propuesta sin aceptar no es un acuerdo")
        .isFalse();

    responderAjuste(cliente, id, "aceptacion", 1);

    assertThat(aCualquiera(primero).get("hayUnoPosterior").asBoolean()).isTrue();
    assertThat(aCualquiera(codigo(id, 2)).get("hayUnoPosterior").asBoolean()).isFalse();
  }

  @Test
  void seReconoceComoSeaQueLoHayanCopiado() {
    String codigo = codigo(solicitudAceptada(), 1);
    String aMano = codigo.toLowerCase().replace("moi-", "").replace('-', ' ');

    assertThat(aCualquiera(aMano).get("codigo").asString()).isEqualTo(codigo);
  }

  @ParameterizedTest
  @ValueSource(strings = {"MOI-2222-2222-2222", "1", "' OR 1=1 --"})
  void unCodigoQueNadieEmitioNoSeReconoce(String codigo) {
    solicitudAceptada();

    HttpResponse<String> respuesta = abrirNavegador().get(comprobar(codigo));

    assertThat(respuesta.statusCode()).isEqualTo(404);
    assertThat(codigoDeError(respuesta)).isEqualTo("CODIGO_DESCONOCIDO");
  }

  private JsonNode respuesta(NavegadorDePrueba quien, String ruta) {
    HttpResponse<String> respuesta = quien.get(ruta);
    assertThat(respuesta.statusCode()).isEqualTo(200);
    return json(respuesta);
  }

  /** Lo que responde a alguien sin cuenta. */
  private JsonNode aCualquiera(String codigo) {
    return respuesta(abrirNavegador(), comprobar(codigo));
  }

  private static String comprobar(String codigo) {
    return "/api/constancias/"
        + URLEncoder.encode(codigo, StandardCharsets.UTF_8).replace("+", "%20");
  }

  private String codigo(long idSolicitud, int numero) {
    return jdbc.queryForObject(
        "SELECT codigo FROM acuerdo_servicio WHERE id_solicitud_servicio = ? AND numero = ?",
        String.class,
        idSolicitud,
        numero);
  }
}
