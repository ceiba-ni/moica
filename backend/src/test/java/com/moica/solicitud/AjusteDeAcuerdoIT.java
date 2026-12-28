package com.moica.solicitud;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moica.NavegadorDePrueba;
import com.moica.chat.EscenarioDeChat;
import java.math.BigDecimal;
import java.net.http.HttpResponse;
import java.time.OffsetDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Consumer;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.JsonNode;

/**
 * Cambiar lo acordado después de contratar.
 *
 * <p>El prestador es siempre {@code navegador} y se contrata por C$750. Cada prueba comprueba el
 * efecto y también que, mientras nadie acepte, siga rigiendo el acuerdo anterior.
 */
class AjusteDeAcuerdoIT extends EscenarioDeChat {

  private static final String CON_CABLE = "Cambiar el sifón, sellar la fuga y cambiar el cable.";

  @Test
  void deSetecientosCincuentaANovecientosQuedanDosAcuerdosYNingunBorrador() {
    long id = solicitudPendiente();
    ofertar(navegador, id, 0, "800.00");
    ofertar(cliente, id, 1, "700.00");
    ofertar(navegador, id, 2, "750.00");
    JsonNode primero = json(aceptar(cliente, id, 3)).get("acuerdo");

    Map<String, Object> propuesta = ajuste(1, 0, "950.00");
    propuesta.put("alcance", CON_CABLE);
    JsonNode pendiente = json(proponerAjuste(navegador, id, propuesta));
    assertThat(pendiente.get("acuerdo")).isEqualTo(primero);
    assertThat(pendiente.get("ajuste").get("estado").asString()).isEqualTo("VIGENTE");
    assertThat(pendiente.get("ajuste").get("alcance").asString()).isEqualTo(CON_CABLE);

    Map<String, Object> contraoferta = ajuste(1, 1, "900.00");
    contraoferta.put("alcance", CON_CABLE);
    assertThat(proponerAjuste(cliente, id, contraoferta).statusCode()).isEqualTo(200);
    JsonNode detalle = json(responderAjuste(navegador, id, "aceptacion", 2));

    JsonNode vigente = detalle.get("acuerdo");
    assertThat(vigente.get("numero").asInt()).isEqualTo(2);
    assertThat(vigente.get("total").asString()).isEqualTo("900.00");
    assertThat(vigente.get("motivo").asString())
        .isEqualTo("El cable está quemado y hay que cambiarlo.");
    assertThat(vigente.get("idAutor").asLong()).isEqualTo(idDeCuenta(CORREO_CLIENTE));
    assertThat(vigente.get("idAceptante").asLong()).isEqualTo(idDeCuenta(CORREO));
    assertThat(vigente.get("fechaServicio")).isEqualTo(primero.get("fechaServicio"));
    assertThat(detalle.get("acuerdosAnteriores")).containsExactly(primero);
    assertThat(detalle.get("ajuste").get("estado").asString()).isEqualTo("ACEPTADO");
    assertThat(detalle.get("estadoActual").asString()).isEqualTo("ACEPTADA");
    assertThat(jdbc.queryForList("SELECT importe FROM acuerdo_servicio", BigDecimal.class))
        .containsExactlyInAnyOrder(new BigDecimal("750.00"), new BigDecimal("900.00"));
    assertThat(cambiosRegistrados(id)).isEqualTo(2);
  }

  @Test
  void rechazarDejaElMismoAcuerdoYCualquieraPuedeProponerOtraCosa() {
    long id = solicitudAceptada();
    JsonNode acuerdo = json(proponerAjuste(navegador, id, ajuste(1, 0, "950.00"))).get("acuerdo");

    assertThat(codigoDeError(responderAjuste(navegador, id, "rechazo", 1)))
        .isEqualTo("CAMBIO_PROPIO");
    for (int intento = 0; intento < 2; intento++) {
      HttpResponse<String> rechazo = responderAjuste(cliente, id, "rechazo", 1);
      assertThat(rechazo.statusCode()).isEqualTo(200);
      assertThat(json(rechazo).get("acuerdo")).isEqualTo(acuerdo);
      assertThat(json(rechazo).get("ajuste").get("estado").asString()).isEqualTo("RECHAZADO");
    }
    assertThat(codigoDeError(responderAjuste(cliente, id, "aceptacion", 1)))
        .isEqualTo("CAMBIO_NO_VIGENTE");
    assertThat(filas("acuerdo_servicio")).isOne();

    // Insistir con lo mismo no aporta; otra cifra, sí. Tras una respuesta no hay espera.
    assertThat(codigoDeError(proponerAjuste(navegador, id, ajuste(1, 1, "950.00"))))
        .isEqualTo("CAMBIO_SIN_DIFERENCIAS");
    assertThat(proponerAjuste(navegador, id, ajuste(1, 1, "880.00")).statusCode()).isEqualTo(200);
    assertThat(responderAjuste(cliente, id, "aceptacion", 2).statusCode()).isEqualTo(200);
  }

  @Test
  void soloQuienPropusoRetiraYLoRetiradoYaNoSeAcepta() {
    long id = solicitudAceptada();
    proponerAjuste(navegador, id, ajuste(1, 0, "950.00"));

    assertThat(codigoDeError(responderAjuste(cliente, id, "retiro", 1))).isEqualTo("CAMBIO_AJENO");
    for (int intento = 0; intento < 2; intento++) {
      JsonNode retirado = json(responderAjuste(navegador, id, "retiro", 1));
      assertThat(retirado.get("ajuste").get("estado").asString()).isEqualTo("RETIRADO");
      assertThat(retirado.get("acuerdo").get("total").asString()).isEqualTo("750.00");
    }
    for (String respuesta : List.of("aceptacion", "rechazo")) {
      assertThat(codigoDeError(responderAjuste(cliente, id, respuesta, 1)))
          .isEqualTo("CAMBIO_NO_VIGENTE");
    }
    // Retirar no sirve para saltarse la espera; pasada la espera, sí se puede volver a proponer.
    assertThat(codigoDeError(proponerAjuste(navegador, id, ajuste(1, 1, "940.00"))))
        .isEqualTo("CAMBIOS_MUY_SEGUIDOS");
    dejarPasarLaEspera();
    assertThat(proponerAjuste(navegador, id, ajuste(1, 1, "950.00")).statusCode()).isEqualTo(200);
  }

  @Test
  void sePuedeCambiarSoloElHorario() {
    long id = solicitudAceptada();
    JsonNode primero = detalle(cliente, id).get("acuerdo");

    JsonNode pendiente = json(proponerAjuste(cliente, id, soloHorario(1, 0, HORARIO.plusHours(5))));
    JsonNode vigente = json(responderAjuste(navegador, id, "aceptacion", 1)).get("acuerdo");

    assertThat(pendiente.get("ajuste").get("total")).isEqualTo(primero.get("total"));
    assertThat(OffsetDateTime.parse(vigente.get("fechaServicio").asString()).toInstant())
        .isEqualTo(HORARIO.plusHours(5).toInstant());
    for (String igual : List.of("importe", "unidadPrecio", "cantidad", "total", "alcance")) {
      assertThat(vigente.get(igual)).as(igual).isEqualTo(primero.get(igual));
    }
  }

  @Test
  void conLaHoraYaPasadaSeAjustaElPrecioPeroUnHorarioNuevoTieneQueSerFuturo() {
    long id = solicitudAceptada();
    enElAcuerdo("fecha_servicio = now() - interval '2 hours'");

    HttpResponse<String> pasado =
        proponerAjuste(cliente, id, soloHorario(1, 0, OffsetDateTime.now().minusMinutes(5)));
    assertThat(pasado.statusCode()).isEqualTo(400);
    assertThat(pasado.body()).contains("fechaServicio").contains("deben ser futuras");
    assertThat(filas("ajuste_acuerdo")).isZero();

    assertThat(proponerAjuste(navegador, id, ajuste(1, 0, "900.00")).statusCode()).isEqualTo(200);
    assertThat(responderAjuste(cliente, id, "aceptacion", 1).statusCode()).isEqualTo(200);
  }

  @Test
  void unHorarioPropuestoQueYaPasoNoSeAcepta() {
    long id = solicitudAceptada();
    proponerAjuste(cliente, id, soloHorario(1, 0, HORARIO.plusHours(5)));
    jdbc.update("UPDATE ajuste_acuerdo SET fecha_servicio = now() - interval '1 minute'");

    assertThat(codigoDeError(responderAjuste(navegador, id, "aceptacion", 1)))
        .isEqualTo("CAMBIO_NO_VIGENTE");
    assertThat(filas("acuerdo_servicio")).isOne();
    assertThat(responderAjuste(navegador, id, "rechazo", 1).statusCode()).isEqualTo(200);
  }

  @Test
  void unaPestanaViejaNoDecideSobreLoQueNoVio() {
    long id = solicitudAceptada();
    proponerAjuste(navegador, id, ajuste(1, 0, "950.00"));
    proponerAjuste(cliente, id, ajuste(1, 1, "900.00"));

    // El cliente ya respondió otra cosa: quien mira C$950 no puede decidir sobre C$900.
    for (String respuesta : List.of("aceptacion", "rechazo")) {
      assertThat(codigoDeError(responderAjuste(navegador, id, respuesta, 1)))
          .isEqualTo("CAMBIO_DESACTUALIZADO");
    }
    assertThat(codigoDeError(proponerAjuste(navegador, id, ajuste(1, 1, "940.00"))))
        .isEqualTo("CAMBIO_DESACTUALIZADO");
    responderAjuste(navegador, id, "aceptacion", 2);

    // La diferencia que veía era contra C$750: tiene que mirar los C$900 antes de proponer.
    assertThat(codigoDeError(proponerAjuste(cliente, id, ajuste(1, 2, "800.00"))))
        .isEqualTo("ACUERDO_DESACTUALIZADO");
    assertThat(proponerAjuste(cliente, id, ajuste(2, 2, "800.00")).statusCode()).isEqualTo(200);
  }

  @Test
  void repetirUnaPeticionTrasPerderLaRespuestaNoDuplicaNada() {
    long id = solicitudAceptada();
    JsonNode propuesta = json(proponerAjuste(navegador, id, ajuste(1, 0, "950.00")));
    assertThat(json(proponerAjuste(navegador, id, ajuste(1, 0, "950.00")))).isEqualTo(propuesta);

    JsonNode aceptada = json(responderAjuste(cliente, id, "aceptacion", 1));
    assertThat(json(responderAjuste(cliente, id, "aceptacion", 1))).isEqualTo(aceptada);

    assertThat(filas("acuerdo_servicio")).isEqualTo(2);
    assertThat(filas("ajuste_acuerdo")).isOne();
  }

  @Test
  void corregirSinPausaEsperaPeroResponderNo() {
    long id = solicitudAceptada();
    proponerAjuste(navegador, id, ajuste(1, 0, "950.00"));

    HttpResponse<String> seguida = proponerAjuste(navegador, id, ajuste(1, 1, "940.00"));
    assertThat(seguida.statusCode()).isEqualTo(429);
    assertThat(codigoDeError(seguida)).isEqualTo("CAMBIOS_MUY_SEGUIDOS");
    assertThat(proponerAjuste(cliente, id, ajuste(1, 1, "900.00")).statusCode()).isEqualTo(200);
    assertThat(proponerAjuste(navegador, id, ajuste(1, 2, "920.00")).statusCode()).isEqualTo(200);
    dejarPasarLaEspera();
    assertThat(proponerAjuste(navegador, id, ajuste(1, 3, "910.00")).statusCode()).isEqualTo(200);
  }

  @Test
  void loQueNoCambiaNadaNoEsUnaPropuesta() {
    long id = solicitudAceptada();
    Map<String, Object> vacio = ajuste(1, 0, "750.00");
    vacio.remove("precio");
    Map<String, Object> mismoAlcance = ajuste(1, 0, "750.00");
    mismoAlcance.put("alcance", "Cambiar el  sifón y sellar la fuga. ");

    for (Map<String, Object> igual : List.of(vacio, ajuste(1, 0, "750"), mismoAlcance)) {
      HttpResponse<String> respuesta = proponerAjuste(cliente, id, igual);
      assertThat(respuesta.statusCode()).isEqualTo(409);
      assertThat(codigoDeError(respuesta)).isEqualTo("CAMBIO_SIN_DIFERENCIAS");
    }
    proponerAjuste(navegador, id, ajuste(1, 0, "950.00"));
    // Proponer lo mismo que ya propuso la otra persona es aceptar, y eso tiene su acción.
    assertThat(codigoDeError(proponerAjuste(cliente, id, ajuste(1, 1, "950.00"))))
        .isEqualTo("CAMBIO_SIN_DIFERENCIAS");
    // Explicarlo mejor sí cambia algo para quien tiene que decidir.
    dejarPasarLaEspera();
    Map<String, Object> conOtroMotivo = ajuste(1, 1, "950.00");
    conOtroMotivo.put("motivo", "Son seis metros de cable desde la caja.");
    assertThat(proponerAjuste(navegador, id, conOtroMotivo).statusCode()).isEqualTo(200);
  }

  @Test
  void rechazaPropuestasIncompletasOImposibles() {
    long id = solicitudAceptada();
    List<Consumer<Map<String, Object>>> defectos =
        List.of(
            pedido -> pedido.remove("motivo"),
            pedido -> pedido.put("motivo", " \u200B "),
            pedido -> pedido.put("motivo", "a".repeat(501)),
            pedido -> pedido.put("alcance", "  "),
            pedido -> pedido.put("alcance", "a".repeat(3001)),
            pedido -> pedido.remove("acuerdoVisto"),
            pedido -> pedido.remove("revisionVista"),
            pedido -> pedido.put("precio", Map.of("importe", 900)),
            pedido -> pedido.put("precio", Map.of("importe", 0, "unidadPrecio", "TRABAJO")),
            pedido -> pedido.put("precio", Map.of("importe", 1.001, "unidadPrecio", "TRABAJO")),
            pedido -> pedido.put("precio", Map.of("importe", 9, "unidadPrecio", "OTRA")),
            pedido ->
                pedido.put(
                    "precio", Map.of("importe", 9, "unidadPrecio", "TRABAJO", "cantidad", 2)));

    for (int i = 0; i < defectos.size(); i++) {
      Map<String, Object> pedido = ajuste(1, 0, "900.00");
      defectos.get(i).accept(pedido);
      assertThat(proponerAjuste(cliente, id, pedido).statusCode()).as("caso %d", i).isEqualTo(400);
    }
    assertThat(filas("ajuste_acuerdo")).isZero();
  }

  @Test
  void unaTarifaCambiaDeCantidadYDeTotal() {
    long id = solicitudPendiente();
    Map<String, Object> porHora = oferta(0, "180.00");
    porHora.put("unidadPrecio", "HORA");
    porHora.put("cantidad", 4);
    ofertar(navegador, id, porHora);
    aceptar(cliente, id, 1);

    Map<String, Object> dosHorasMas = ajuste(1, 0, "180.00");
    dosHorasMas.put("precio", Map.of("importe", 180, "unidadPrecio", "HORA", "cantidad", 6));
    proponerAjuste(navegador, id, dosHorasMas);
    JsonNode detalle = json(responderAjuste(cliente, id, "aceptacion", 1));

    assertThat(detalle.get("acuerdosAnteriores").get(0).get("total").asString())
        .isEqualTo("720.00");
    assertThat(detalle.get("acuerdo").get("total").asString()).isEqualTo("1080.00");
  }

  @Test
  void soloSeAjustaUnaContratacionAbiertaConCondicionesRegistradas() {
    long pendiente = solicitudPendiente();
    ofertar(navegador, pendiente, 0, "800.00");
    assertThat(codigoDeError(proponerAjuste(cliente, pendiente, ajuste(1, 0, "900.00"))))
        .isEqualTo("TRANSICION_NO_PERMITIDA");

    long cancelada = solicitudAceptada();
    cancelarConMotivo(cliente, cancelada, "Imprevisto");
    assertThat(codigoDeError(proponerAjuste(cliente, cancelada, ajuste(1, 0, "900.00"))))
        .isEqualTo("TRANSICION_NO_PERMITIDA");

    long antigua = solicitudAceptada();
    jdbc.execute("TRUNCATE constancia_emitida, ajuste_acuerdo, acuerdo_servicio");
    assertThat(codigoDeError(proponerAjuste(cliente, antigua, ajuste(1, 0, "900.00"))))
        .isEqualTo("SIN_ACUERDO_REGISTRADO");
    JsonNode detalle = detalle(cliente, antigua);
    assertThat(detalle.get("acuerdo").isNull()).isTrue();
    assertThat(detalle.get("acuerdosAnteriores")).isEmpty();
    assertThat(detalle.get("ajuste").isNull()).isTrue();
    // Tampoco la base admite un cambio sobre un acuerdo que no existe.
    assertThatThrownBy(
            () ->
                jdbc.update(
                    """
                    INSERT INTO ajuste_acuerdo (id_solicitud_servicio, revision, numero_base,
                        id_autor, motivo, importe, unidad_precio, alcance, fecha_servicio,
                        fecha_propuesta)
                    VALUES (?, 1, 1, ?, 'Motivo', 900, 'TRABAJO', 'Alcance', now(), now())
                    """,
                    antigua,
                    idDeCuenta(CORREO)))
        .hasMessageContaining("fk_ajuste_acuerdo_base");
  }

  @Test
  void completarConUnCambioPendienteExigeConfirmarQueSeDescarta() {
    long id = solicitudAceptada();
    proponerAjuste(navegador, id, ajuste(1, 0, "950.00"));

    assertThat(codigoDeError(completar(navegador, id))).isEqualTo("CAMBIO_PENDIENTE");
    JsonNode intacta = detalle(navegador, id);
    assertThat(intacta.get("estadoActual").asString()).isEqualTo("ACEPTADA");
    assertThat(intacta.get("ajuste").get("estado").asString()).isEqualTo("VIGENTE");

    JsonNode cerrada =
        json(completar(navegador, id, Map.of("acuerdoVisto", 1, "cambioADescartar", 1)));
    assertThat(cerrada.get("estadoActual").asString()).isEqualTo("COMPLETADA");
    assertThat(cerrada.get("acuerdo").get("total").asString()).isEqualTo("750.00");
    assertThat(cerrada.get("ajuste").get("estado").asString()).isEqualTo("DESCARTADO");
    assertThat(cerrada.get("ajuste").get("fechaRespuesta").isNull()).isFalse();
    assertThat(filas("acuerdo_servicio")).isOne();
    for (String respuesta : List.of("aceptacion", "rechazo")) {
      assertThat(codigoDeError(responderAjuste(cliente, id, respuesta, 1)))
          .isEqualTo("TRANSICION_NO_PERMITIDA");
    }
  }

  @Test
  void noSeCompletaSobreUnAcuerdoOUnCambioQueNoSeVio() {
    long id = solicitudAceptada();
    proponerAjuste(navegador, id, ajuste(1, 0, "950.00"));
    proponerAjuste(cliente, id, ajuste(1, 1, "900.00"));

    // Confirmó descartar C$950, pero lo pendiente ahora es C$900.
    assertThat(
            codigoDeError(
                completar(navegador, id, Map.of("acuerdoVisto", 1, "cambioADescartar", 1))))
        .isEqualTo("CAMBIO_PENDIENTE");
    responderAjuste(navegador, id, "aceptacion", 2);
    for (Map<String, Object> viejo :
        List.<Map<String, Object>>of(Map.of("acuerdoVisto", 1), Map.of())) {
      assertThat(codigoDeError(completar(navegador, id, viejo)))
          .isEqualTo("ACUERDO_DESACTUALIZADO");
    }
    assertThat(completar(navegador, id, Map.of("acuerdoVisto", 2)).statusCode()).isEqualTo(200);
  }

  @Test
  void siElCambioSeRetiroMientrasConfirmabaSeCompletaIgual() {
    long id = solicitudAceptada();
    proponerAjuste(cliente, id, ajuste(1, 0, "700.00"));
    responderAjuste(cliente, id, "retiro", 1);

    JsonNode cerrada =
        json(completar(navegador, id, Map.of("acuerdoVisto", 1, "cambioADescartar", 1)));

    assertThat(cerrada.get("estadoActual").asString()).isEqualTo("COMPLETADA");
    assertThat(cerrada.get("ajuste").get("estado").asString()).isEqualTo("RETIRADO");
  }

  @Test
  void cancelarDescartaElCambioPendienteYConservaLoAcordado() {
    long id = solicitudAceptada();
    proponerAjuste(navegador, id, ajuste(1, 0, "950.00"));

    JsonNode cancelada = json(cancelarConMotivo(cliente, id, "Me mudé."));

    assertThat(cancelada.get("estadoActual").asString()).isEqualTo("CANCELADA");
    assertThat(cancelada.get("acuerdo").get("total").asString()).isEqualTo("750.00");
    assertThat(cancelada.get("ajuste").get("estado").asString()).isEqualTo("DESCARTADO");
  }

  @Test
  void unaContratacionSinCondicionesRegistradasSeCompletaComoAntes() {
    long id = solicitudAceptada();
    jdbc.execute("TRUNCATE constancia_emitida, ajuste_acuerdo, acuerdo_servicio");

    assertThat(completar(navegador, id, Map.of()).statusCode()).isEqualTo(200);
  }

  @Test
  void lasBandejasLlevanLoVigenteYElCambioPorResponder() {
    long id = solicitudAceptada();
    proponerAjuste(navegador, id, ajuste(1, 0, "950.00"));

    for (JsonNode fila :
        List.of(
            json(cliente.get(RUTA_SOLICITUDES + "/enviadas")).get(0),
            json(navegador.get(RUTA_SOLICITUDES + "/recibidas")).get(0))) {
      assertThat(fila.get("acuerdo").get("total").asString()).isEqualTo("750.00");
      assertThat(fila.get("ajuste").get("total").asString()).isEqualTo("950.00");
      assertThat(fila.get("ajuste").get("idAutor").asLong()).isEqualTo(idDeCuenta(CORREO));
    }
    responderAjuste(cliente, id, "aceptacion", 1);
    JsonNode despues = json(cliente.get(RUTA_SOLICITUDES + "/enviadas")).get(0);
    assertThat(despues.get("acuerdo").get("numero").asInt()).isEqualTo(2);
    assertThat(despues.get("ajuste").get("estado").asString()).isEqualTo("ACEPTADO");
  }

  @Test
  void unTerceroNoVeNiTocaElCambioYSinSesionTampoco() {
    long id = solicitudAceptada();
    proponerAjuste(navegador, id, ajuste(1, 0, "950.00"));
    NavegadorDePrueba tercero = cuentaAutenticada(CORREO_TERCERO);

    for (HttpResponse<String> intento :
        List.of(
            proponerAjuste(tercero, id, ajuste(1, 1, "1.00")),
            responderAjuste(tercero, id, "aceptacion", 1),
            responderAjuste(tercero, id, "rechazo", 1),
            responderAjuste(tercero, id, "retiro", 1))) {
      assertThat(intento.statusCode()).isEqualTo(404);
      assertThat(codigoDeError(intento)).isEqualTo("RECURSO_NO_ENCONTRADO");
    }
    assertThat(responderAjuste(abrirNavegador(), id, "aceptacion", 1).statusCode()).isIn(401, 403);
    assertThat(filas("acuerdo_servicio")).isOne();
  }

  @ParameterizedTest
  @ValueSource(booleans = {true, false})
  void conUnaCuentaRestringidaNadieCambiaElAcuerdo(boolean restringidoElAutor) {
    long id = solicitudAceptada();
    proponerAjuste(navegador, id, ajuste(1, 0, "950.00"));
    restringirCuenta(restringidoElAutor ? CORREO : CORREO_CLIENTE);

    assertThat(codigoDeError(responderAjuste(cliente, id, "aceptacion", 1)))
        .isEqualTo(restringidoElAutor ? "CONTRAPARTE_NO_DISPONIBLE" : "CUENTA_RESTRINGIDA");
    NavegadorDePrueba restringida = restringidoElAutor ? navegador : cliente;
    assertThat(codigoDeError(proponerAjuste(restringida, id, ajuste(1, 1, "800.00"))))
        .isEqualTo("CUENTA_RESTRINGIDA");
    assertThat(filas("acuerdo_servicio")).isOne();
  }

  @Test
  void perderLaVerificacionBasicaNoCongelaLoYaContratado() {
    long id = solicitudAceptada();
    assertThat(revocarBasica(administradora(CORREO_OTRO_ADMIN)).statusCode()).isEqualTo(200);

    assertThat(proponerAjuste(navegador, id, ajuste(1, 0, "900.00")).statusCode()).isEqualTo(200);
    assertThat(responderAjuste(cliente, id, "aceptacion", 1).statusCode()).isEqualTo(200);
  }

  @Test
  void cadaAcuerdoGuardaLosNombresDeSuMomento() {
    long id = solicitudAceptada();
    JsonNode primero = detalle(cliente, id).get("acuerdo");
    jdbc.update("UPDATE usuario SET nombre_completo = 'Nombre nuevo'");
    jdbc.update("UPDATE perfil_prestador SET nombre_publico = 'Taller nuevo'");
    jdbc.update("UPDATE servicio_publicado SET nombre = 'Anuncio nuevo'");

    proponerAjuste(navegador, id, ajuste(1, 0, "900.00"));
    JsonNode detalle = json(responderAjuste(cliente, id, "aceptacion", 1));

    assertThat(detalle.get("acuerdosAnteriores")).containsExactly(primero);
    JsonNode vigente = detalle.get("acuerdo");
    assertThat(vigente.get("nombreCliente").asString()).isEqualTo("Nombre nuevo");
    assertThat(vigente.get("nombrePrestador").asString()).isEqualTo("Taller nuevo");
    // El servicio es el que se contrató, no cómo se llame hoy el anuncio.
    assertThat(vigente.get("nombreServicio")).isEqualTo(primero.get("nombreServicio"));
  }

  @Test
  void siFallaElAcuerdoNuevoElCambioSiguePendiente() {
    long id = solicitudAceptada();
    proponerAjuste(navegador, id, ajuste(1, 0, "950.00"));
    jdbc.execute(
        "ALTER TABLE acuerdo_servicio ADD CONSTRAINT ck_fallo_prueba CHECK (importe <> 950)");
    try {
      assertThat(responderAjuste(cliente, id, "aceptacion", 1).statusCode()).isEqualTo(500);
    } finally {
      jdbc.execute("ALTER TABLE acuerdo_servicio DROP CONSTRAINT ck_fallo_prueba");
    }
    assertThat(jdbc.queryForObject("SELECT estado FROM ajuste_acuerdo", String.class))
        .isEqualTo("VIGENTE");
    assertThat(filas("acuerdo_servicio")).isOne();
    assertThat(responderAjuste(cliente, id, "aceptacion", 1).statusCode()).isEqualTo(200);
  }

  private static Map<String, Object> soloHorario(
      int acuerdoVisto, int revisionVista, OffsetDateTime horario) {
    Map<String, Object> cuerpo = new HashMap<>();
    cuerpo.put("acuerdoVisto", acuerdoVisto);
    cuerpo.put("revisionVista", revisionVista);
    cuerpo.put("fechaServicio", horario.toString());
    cuerpo.put("motivo", "En la mañana no va a haber nadie en la casa.");
    return cuerpo;
  }

  /** Simula el paso del tiempo: un acuerdo no admite cambios, así que se aparta el disparador. */
  private void enElAcuerdo(String cambio) {
    jdbc.execute("ALTER TABLE acuerdo_servicio DISABLE TRIGGER tr_acuerdo_servicio_inmutable");
    try {
      jdbc.update("UPDATE acuerdo_servicio SET " + cambio);
    } finally {
      jdbc.execute("ALTER TABLE acuerdo_servicio ENABLE TRIGGER tr_acuerdo_servicio_inmutable");
    }
  }

  private void dejarPasarLaEspera() {
    jdbc.update("UPDATE ajuste_acuerdo SET fecha_propuesta = fecha_propuesta - interval '1 hour'");
  }

  private JsonNode detalle(NavegadorDePrueba desde, long idSolicitud) {
    return json(desde.get(RUTA_SOLICITUDES + "/" + idSolicitud));
  }

  private int filas(String tabla) {
    return Objects.requireNonNull(
        jdbc.queryForObject("SELECT count(*) FROM " + tabla, Integer.class));
  }
}
