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

  @Test
  void lasDosPartesComparanSuCopiaConElAcuerdoDeEseCodigo() {
    long id = solicitudAceptada();
    proponerAjuste(navegador, id, ajuste(1, 0, "900.00"));
    responderAjuste(cliente, id, "aceptacion", 1);
    completar(navegador, id);

    for (NavegadorDePrueba parte : List.of(cliente, navegador)) {
      JsonNode anterior = respuesta(parte, comparar(codigo(id, 1)));
      assertThat(anterior.get("idSolicitudServicio").asLong()).isEqualTo(id);
      assertThat(anterior.get("acuerdo").get("numero").asInt()).isEqualTo(1);
      assertThat(anterior.get("acuerdo").get("total").asString()).isEqualTo("750.00");
      JsonNode ultimo = respuesta(parte, comparar(codigo(id, 2)));
      assertThat(ultimo.get("acuerdo").get("total").asString()).isEqualTo("900.00");
    }
  }

  @ParameterizedTest
  @ValueSource(booleans = {true, false})
  void quienNoParticipaNoVeLoAcordadoAunqueTengaElCodigo(boolean conSesion) {
    String codigo = codigo(solicitudAceptada(), 1);
    NavegadorDePrueba ajeno = conSesion ? cuentaAutenticada(CORREO_TERCERO) : abrirNavegador();

    HttpResponse<String> respuesta = ajeno.get(comparar(codigo));
    HttpResponse<String> inexistente = ajeno.get(comparar("MOI-2222-2222-2222"));

    assertThat(respuesta.statusCode()).isEqualTo(conSesion ? 404 : 401);
    assertThat(inexistente.statusCode()).isEqualTo(respuesta.statusCode());
    assertThat(loQueDice(respuesta))
        .as("no se distingue de un código que nadie emitió")
        .isEqualTo(loQueDice(inexistente))
        .doesNotContain("750.00");
  }

  /** El error sin lo que cambia en cada petición: cuándo fue y qué ruta se pidió. */
  private String loQueDice(HttpResponse<String> error) {
    JsonNode cuerpo = json(error);
    return cuerpo.get("codigo").asString() + ": " + cuerpo.get("mensaje").asString();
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

  private static String comparar(String codigo) {
    return comprobar(codigo) + "/acuerdo";
  }

  private String codigo(long idSolicitud, int numero) {
    return jdbc.queryForObject(
        "SELECT codigo FROM acuerdo_servicio WHERE id_solicitud_servicio = ? AND numero = ?",
        String.class,
        idSolicitud,
        numero);
  }
}
