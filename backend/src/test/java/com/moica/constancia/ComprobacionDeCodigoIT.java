package com.moica.constancia;

import static org.assertj.core.api.Assertions.assertThat;

import com.moica.NavegadorDePrueba;
import java.net.URLEncoder;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.OffsetDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.JsonNode;

/** Qué puede saber cada quien a partir del código impreso en una constancia. */
class ComprobacionDeCodigoIT extends EscenarioDeConstancia {

  @Test
  void cualquieraCompruebaElCodigoYTodosVenLoMismoSinDatosDelAcuerdo() {
    String codigo = codigoEmitido(cliente, solicitudAceptada());
    NavegadorDePrueba tercera = cuentaAutenticada(CORREO_TERCERO);

    JsonNode cuerpo = respuesta(abrirNavegador(), comprobar(codigo));

    assertThat(List.of(tercera, cliente, navegador))
        .allSatisfy(quien -> assertThat(respuesta(quien, comprobar(codigo))).isEqualTo(cuerpo));
    assertThat(cuerpo.propertyNames())
        .containsExactlyInAnyOrder("codigo", "fechaEmision", "fechaAcuerdo", "hayUnoPosterior");
    assertThat(cuerpo.get("codigo").asString()).isEqualTo(codigo);
    assertThat(cuerpo.get("hayUnoPosterior").asBoolean()).isFalse();
  }

  @Test
  void elCodigoAnteriorSeSigueReconociendoYAvisaQueHayOtroAcuerdo() {
    long id = solicitudAceptada();
    String primero = codigoEmitido(cliente, id);
    proponerAjuste(navegador, id, ajuste(1, 0, "900.00"));
    assertThat(aCualquiera(primero).get("hayUnoPosterior").asBoolean())
        .as("una propuesta sin aceptar no es un acuerdo")
        .isFalse();

    responderAjuste(cliente, id, "aceptacion", 1);

    assertThat(aCualquiera(primero).get("hayUnoPosterior").asBoolean()).isTrue();
    String segundo = codigoEmitido(cliente, id);
    assertThat(segundo).isNotEqualTo(primero);
    assertThat(aCualquiera(segundo).get("hayUnoPosterior").asBoolean()).isFalse();
  }

  /** El mismo acuerdo, descargado antes y después del cierre, son dos documentos distintos. */
  @Test
  void cadaEmisionSeCompruebaPorSeparadoAunqueElAcuerdoSeaElMismo() {
    long id = solicitudAceptada();
    String abierta = codigoEmitido(cliente, id);
    JsonNode antes = aCualquiera(abierta);
    completar(navegador, id);
    String cerrada = codigoEmitido(cliente, id);

    assertThat(cerrada).isNotEqualTo(abierta);
    assertThat(aCualquiera(abierta))
        .as("lo que se dice de la primera no cambia con el cierre ni con otra descarga")
        .isEqualTo(antes);
    JsonNode despues = aCualquiera(cerrada);
    assertThat(despues.get("fechaAcuerdo")).isEqualTo(antes.get("fechaAcuerdo"));
    assertThat(emisionDe(despues)).isAfter(emisionDe(antes));
    assertThat(despues.get("hayUnoPosterior").asBoolean()).isFalse();

    assertThat(respuesta(cliente, comparar(abierta)).get("estadoAlEmitir").asString())
        .isEqualTo("ACEPTADA");
    assertThat(respuesta(cliente, comparar(cerrada)).get("estadoAlEmitir").asString())
        .isEqualTo("COMPLETADA");
  }

  @Test
  void unAcuerdoDelQueNadieDescargoConstanciaNoTieneCodigoQueReconocer() {
    solicitudAceptada();

    assertThat(jdbc.queryForObject("SELECT count(*) FROM constancia_emitida", Integer.class))
        .isZero();
    assertThat(
            jdbc.queryForList(
                "SELECT column_name FROM information_schema.columns"
                    + " WHERE table_name = 'acuerdo_servicio' AND column_name = 'codigo'"))
        .isEmpty();
  }

  @Test
  void seReconoceComoSeaQueLoHayanCopiado() {
    String codigo = codigoEmitido(cliente, solicitudAceptada());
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
    String delPrimero = codigoEmitido(cliente, id);
    proponerAjuste(navegador, id, ajuste(1, 0, "900.00"));
    responderAjuste(cliente, id, "aceptacion", 1);
    completar(navegador, id);
    String delUltimo = codigoEmitido(navegador, id);

    for (NavegadorDePrueba parte : List.of(cliente, navegador)) {
      JsonNode anterior = respuesta(parte, comparar(delPrimero));
      assertThat(anterior.get("idSolicitudServicio").asLong()).isEqualTo(id);
      assertThat(anterior.get("acuerdo").get("numero").asInt()).isEqualTo(1);
      assertThat(anterior.get("acuerdo").get("total").asString()).isEqualTo("750.00");
      JsonNode ultimo = respuesta(parte, comparar(delUltimo));
      assertThat(ultimo.get("acuerdo").get("total").asString()).isEqualTo("900.00");
    }
  }

  @ParameterizedTest
  @ValueSource(booleans = {true, false})
  void quienNoParticipaNoVeLoAcordadoAunqueTengaElCodigo(boolean conSesion) {
    String codigo = codigoEmitido(cliente, solicitudAceptada());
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

  private static OffsetDateTime emisionDe(JsonNode reconocido) {
    return OffsetDateTime.parse(reconocido.get("fechaEmision").asString());
  }
}
