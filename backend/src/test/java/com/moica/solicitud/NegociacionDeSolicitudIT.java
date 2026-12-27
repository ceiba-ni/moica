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
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.dao.DataAccessException;
import tools.jackson.databind.JsonNode;

/**
 * Negociar antes de contratar: precio visto, oferta, contacto previo y primer acuerdo.
 *
 * <p>El prestador es siempre {@code navegador}. Cada prueba comprueba el efecto y también lo que
 * <em>no</em> debía cambiar: conversar, reportar o rechazar no comprometen a nadie.
 */
class NegociacionDeSolicitudIT extends EscenarioDeChat {

  // --- Precio visto --------------------------------------------------------

  @Test
  void siElPrecioSubeAntesDeEnviarNoSeCreaLaSolicitud() {
    publicarPrecio("800.00", "FIJO", "TRABAJO", true);
    Map<String, Object> pedido = pedidoDeSolicitud(idServicio);
    publicarPrecio("1000.00", "FIJO", "TRABAJO", true);

    HttpResponse<String> respuesta = cliente.post(RUTA_SOLICITUDES, pedido);

    assertThat(respuesta.statusCode()).isEqualTo(409);
    assertThat(codigoDeError(respuesta)).isEqualTo("PRECIO_CAMBIADO");
    assertThat(filas("solicitud_servicio")).isZero();
    // Con las condiciones nuevas a la vista, el mismo caso sí se envía.
    assertThat(enviarSolicitud(cliente, idServicio).statusCode()).isEqualTo(201);
  }

  @Test
  void laMismaCifraConOtroSignificadoTambienExigeRevisar() {
    publicarPrecio("800.00", "FIJO", "TRABAJO", true);
    Map<String, Object> pedido = pedidoDeSolicitud(idServicio);

    for (Runnable cambio :
        new Runnable[] {
          () -> publicarPrecio("800.01", "FIJO", "TRABAJO", true),
          () -> publicarPrecio("800.00", "DESDE", "TRABAJO", true),
          () -> publicarPrecio("800.00", "FIJO", "HORA", true),
          () -> publicarPrecio("800.00", "FIJO", "TRABAJO", false),
          () -> publicarPrecio(null, null, null, null),
          () -> publicarPrecio("800.00", null, null, null)
        }) {
      cambio.run();
      assertThat(codigoDeError(cliente.post(RUTA_SOLICITUDES, pedido)))
          .isEqualTo("PRECIO_CAMBIADO");
    }
    assertThat(filas("solicitud_servicio")).isZero();
  }

  @Test
  void unCambioPosteriorConservaElPrecioVistoYMuestraLosDos() {
    publicarPrecio("800.00", "FIJO", "TRABAJO", true);
    long id = solicitudPendiente();
    assertThat(detalle(cliente, id).get("precioCambio").asBoolean()).isFalse();

    publicarPrecio("1000.00", "FIJO", "TRABAJO", true);

    for (NavegadorDePrueba parte : new NavegadorDePrueba[] {cliente, navegador}) {
      JsonNode detalle = detalle(parte, id);
      assertThat(importe(detalle.get("precioVisto"), "precioReferencia"))
          .isEqualByComparingTo("800.00");
      assertThat(importe(detalle.get("precioVigente"), "precioReferencia"))
          .isEqualByComparingTo("1000.00");
      assertThat(detalle.get("precioCambio").asBoolean()).isTrue();
    }
  }

  @Test
  void seSolicitaConTarifaPrecioHeredadoYAConvenir() {
    publicarPrecio("350.50", "DESDE", "HORA", false);
    JsonNode tarifa = json(enviarSolicitud(cliente, idServicio)).get("precioVisto");
    assertThat(tarifa.get("modalidadPrecio").asString()).isEqualTo("DESDE");
    assertThat(tarifa.get("unidadPrecio").asString()).isEqualTo("HORA");
    assertThat(importe(tarifa, "precioReferencia")).isEqualByComparingTo("350.50");

    publicarPrecio("250.00", null, null, null);
    JsonNode heredado = json(enviarSolicitud(cliente, idServicio)).get("precioVisto");
    assertThat(heredado.get("modalidadPrecio").asString()).isEqualTo("REFERENCIA");
    assertThat(heredado.get("unidadPrecio").isNull()).isTrue();

    publicarPrecio(null, null, null, null);
    JsonNode aConvenir = json(enviarSolicitud(cliente, idServicio)).get("precioVisto");
    assertThat(aConvenir.get("modalidadPrecio").asString()).isEqualTo("A_CONVENIR");
    assertThat(aConvenir.get("precioReferencia").isNull()).isTrue();
  }

  @Test
  void unaSolicitudHistoricaNoInventaElPrecioVisto() {
    long id = solicitudPendiente();
    jdbc.update("UPDATE solicitud_servicio SET precio_visto = NULL, moneda_vista = NULL");

    JsonNode detalle = detalle(cliente, id);

    assertThat(detalle.get("precioVisto").isNull()).isTrue();
    assertThat(detalle.get("precioCambio").asBoolean()).isFalse();
  }

  // --- Oferta y acuerdo ----------------------------------------------------

  @Test
  void soloSeContrataLaUltimaPropuestaConSuHorario() {
    long id = solicitudPendiente();
    OffsetDateTime horarioFinal = HORARIO.plusDays(2);

    assertThat(ofertar(navegador, id, 0, "800.00").statusCode()).isEqualTo(200);
    assertThat(ofertar(cliente, id, 1, "700.00").statusCode()).isEqualTo(200);
    Map<String, Object> ultima = oferta(2, "750.00");
    ultima.put("fechaServicio", horarioFinal.toString());
    assertThat(ofertar(navegador, id, ultima).statusCode()).isEqualTo(200);

    assertThat(codigoDeError(aceptar(cliente, id, 1))).isEqualTo("OFERTA_DESACTUALIZADA");
    assertThat(codigoDeError(aceptar(navegador, id, 2))).isEqualTo("OFERTA_DESACTUALIZADA");
    assertThat(codigoDeError(aceptar(navegador, id, 3))).isEqualTo("OFERTA_PROPIA");
    assertThat(filas("acuerdo_servicio")).isZero();
    assertThat(estadoActualEnBase(id)).isEqualTo("PENDIENTE");

    HttpResponse<String> aceptacion = aceptar(cliente, id, 3);

    assertThat(aceptacion.statusCode()).isEqualTo(200);
    JsonNode detalle = json(aceptacion);
    JsonNode acuerdo = detalle.get("acuerdo");
    assertThat(detalle.get("estadoActual").asString()).isEqualTo("ACEPTADA");
    assertThat(acuerdo.get("numero").asInt()).isEqualTo(1);
    assertThat(importe(acuerdo, "importe")).isEqualByComparingTo("750.00");
    assertThat(OffsetDateTime.parse(acuerdo.get("fechaServicio").asString()).toInstant())
        .isEqualTo(horarioFinal.toInstant());
    assertThat(acuerdo.get("idAutor").asLong()).isEqualTo(idDeCuenta(CORREO));
    assertThat(acuerdo.get("idAceptante").asLong()).isEqualTo(idDeCuenta(CORREO_CLIENTE));
    assertThat(acuerdo.get("nombreServicio").asString()).isEqualTo("Reparación de fugas");
    assertThat(filas("acuerdo_servicio")).isOne();
    assertThat(cambiosRegistrados(id)).isEqualTo(2);
  }

  @Test
  void elPrestadorContrataAlAceptarLaContraofertaDelCliente() {
    long id = solicitudPendiente();
    ofertar(navegador, id, 0, "800.00");
    ofertar(cliente, id, 1, "700.00");

    assertThat(codigoDeError(aceptar(cliente, id, 2))).isEqualTo("OFERTA_PROPIA");
    JsonNode acuerdo = json(aceptar(navegador, id, 2)).get("acuerdo");

    assertThat(importe(acuerdo, "importe")).isEqualByComparingTo("700.00");
    assertThat(acuerdo.get("idAutor").asLong()).isEqualTo(idDeCuenta(CORREO_CLIENTE));
    assertThat(acuerdo.get("idAceptante").asLong()).isEqualTo(idDeCuenta(CORREO));
    assertThat(estadoActualEnBase(id)).isEqualTo("ACEPTADA");
  }

  @Test
  void rechazarLaOfertaNoCierraElCasoYAdmiteOtra() {
    long id = solicitudPendiente();
    ofertar(navegador, id, 0, "800.00");

    assertThat(codigoDeError(rechazarOferta(navegador, id, 1))).isEqualTo("OFERTA_PROPIA");
    assertThat(rechazarOferta(cliente, id, 1).statusCode()).isEqualTo(200);
    assertThat(rechazarOferta(cliente, id, 1).statusCode()).isEqualTo(200);
    assertThat(estadoActualEnBase(id)).isEqualTo("PENDIENTE");
    assertThat(codigoDeError(aceptar(cliente, id, 1))).isEqualTo("OFERTA_NO_VIGENTE");

    // Tras un rechazo no hay espera: quien ofertó puede mejorar su propuesta.
    assertThat(ofertar(navegador, id, 1, "720.00").statusCode()).isEqualTo(200);
    assertThat(aceptar(cliente, id, 2).statusCode()).isEqualTo(200);
  }

  @Test
  void repetirUnaPeticionTrasPerderLaRespuestaNoDuplicaNada() {
    long id = solicitudPendiente();
    assertThat(ofertar(navegador, id, 0, "800.00").statusCode()).isEqualTo(200);
    HttpResponse<String> repetida = ofertar(navegador, id, 0, "800.00");
    assertThat(repetida.statusCode()).isEqualTo(200);
    assertThat(json(repetida).get("oferta").get("revision").asInt()).isEqualTo(1);

    JsonNode primera = json(aceptar(cliente, id, 1));
    HttpResponse<String> segunda = aceptar(cliente, id, 1);

    assertThat(segunda.statusCode()).isEqualTo(200);
    assertThat(json(segunda).get("acuerdo")).isEqualTo(primera.get("acuerdo"));
    assertThat(codigoDeError(aceptar(navegador, id, 1))).isEqualTo("TRANSICION_NO_PERMITIDA");
    assertThat(filas("acuerdo_servicio")).isOne();
    assertThat(cambiosRegistrados(id)).isEqualTo(2);
  }

  @Test
  void unaPestanaViejaNoSustituyeLoQueNoVioNiSeOfertaSinParar() {
    long id = solicitudPendiente();
    ofertar(navegador, id, 0, "800.00");

    assertThat(codigoDeError(ofertar(cliente, id, 0, "700.00"))).isEqualTo("OFERTA_DESACTUALIZADA");
    assertThat(codigoDeError(ofertar(cliente, id, 1, "800.00"))).isEqualTo("OFERTA_SIN_CAMBIOS");
    HttpResponse<String> seguida = ofertar(navegador, id, 1, "810.00");
    assertThat(seguida.statusCode()).isEqualTo(429);
    assertThat(codigoDeError(seguida)).isEqualTo("OFERTAS_MUY_SEGUIDAS");

    // Responder a la otra parte no espera, y no hay tope de rondas.
    for (int ronda = 1; ronda <= 6; ronda++) {
      NavegadorDePrueba autor = ronda % 2 != 0 ? cliente : navegador;
      assertThat(ofertar(autor, id, ronda, (700 + ronda) + ".00").statusCode()).isEqualTo(200);
    }
    assertThat(filas("oferta_solicitud")).isOne();
  }

  @Test
  void unaTarifaMuestraTotalSoloConCantidad() {
    long id = solicitudPendiente();
    Map<String, Object> porHora = oferta(0, "350.50");
    porHora.put("unidadPrecio", "HORA");
    JsonNode sinCantidad = json(ofertar(navegador, id, porHora)).get("oferta");
    assertThat(sinCantidad.get("total").isNull()).isTrue();

    Map<String, Object> conCantidad = oferta(1, "350.50");
    conCantidad.put("unidadPrecio", "HORA");
    conCantidad.put("cantidad", new BigDecimal("3"));
    ofertar(cliente, id, conCantidad);
    JsonNode acuerdo = json(aceptar(navegador, id, 2)).get("acuerdo");

    assertThat(acuerdo.get("unidadPrecio").asString()).isEqualTo("HORA");
    assertThat(importe(acuerdo, "total")).isEqualByComparingTo("1051.50");
  }

  @Test
  void rechazaCondicionesIncompletasOImposibles() {
    long id = solicitudPendiente();
    Map<String, Object> pasada = oferta(0, "800.00");
    pasada.put("fechaServicio", OffsetDateTime.now().minusHours(1).toString());
    Map<String, Object> sinAlcance = oferta(0, "800.00");
    sinAlcance.put("alcance", "   ");
    Map<String, Object> conCantidad = oferta(0, "800.00");
    conCantidad.put("cantidad", 2);
    Map<String, Object> sinDetalle = oferta(0, "800.00");
    sinDetalle.put("unidadPrecio", "OTRA");

    for (Map<String, Object> pedido :
        List.of(
            pasada, sinAlcance, conCantidad, sinDetalle, oferta(0, "0.00"), oferta(0, "10.001"))) {
      assertThat(ofertar(navegador, id, pedido).statusCode()).isEqualTo(400);
    }
    assertThat(filas("oferta_solicitud")).isZero();
  }

  @Test
  void noSeContrataUnHorarioQueYaPaso() {
    long id = solicitudPendiente();
    ofertar(navegador, id, 0, "800.00");
    jdbc.update("UPDATE oferta_solicitud SET fecha_servicio = now() - interval '1 minute'");

    assertThat(codigoDeError(aceptar(cliente, id, 1))).isEqualTo("OFERTA_NO_VIGENTE");
    assertThat(filas("acuerdo_servicio")).isZero();
  }

  @Test
  void siFallaElAcuerdoNoQuedaContratada() {
    long id = solicitudPendiente();
    ofertar(navegador, id, 0, "800.00");
    jdbc.execute(
        "ALTER TABLE acuerdo_servicio ADD CONSTRAINT ck_fallo_prueba CHECK (importe <> 800)");
    try {
      assertThat(aceptar(cliente, id, 1).statusCode()).isEqualTo(500);
    } finally {
      jdbc.execute("ALTER TABLE acuerdo_servicio DROP CONSTRAINT ck_fallo_prueba");
    }
    assertThat(estadoActualEnBase(id)).isEqualTo("PENDIENTE");
    assertThat(cambiosRegistrados(id)).isOne();
    assertThat(jdbc.queryForObject("SELECT estado FROM oferta_solicitud", String.class))
        .isEqualTo("VIGENTE");
    assertThat(aceptar(cliente, id, 1).statusCode()).isEqualTo(200);
  }

  @Test
  void siFallaElHistorialTampocoQuedaElAcuerdo() {
    long id = solicitudPendiente();
    ofertar(navegador, id, 0, "800.00");
    jdbc.execute(
        "ALTER TABLE cambio_estado_solicitud ADD CONSTRAINT ck_fallo_prueba"
            + " CHECK (estado_nuevo <> 'ACEPTADA')");
    try {
      assertThat(aceptar(cliente, id, 1).statusCode()).isEqualTo(500);
    } finally {
      jdbc.execute("ALTER TABLE cambio_estado_solicitud DROP CONSTRAINT ck_fallo_prueba");
    }
    assertThat(filas("acuerdo_servicio")).isZero();
    assertThat(estadoActualEnBase(id)).isEqualTo("PENDIENTE");
  }

  @Test
  void elAcuerdoNoCambiaAunqueCambienElAnuncioYLaBaseLoProtege() {
    long id = solicitudPendiente();
    contratar(navegador, cliente, id);
    JsonNode antes = detalle(cliente, id).get("acuerdo");

    publicarPrecio("9999.00", "FIJO", "TRABAJO", false);
    jdbc.update("UPDATE servicio_publicado SET nombre = 'Otro nombre'");

    assertThat(detalle(navegador, id).get("acuerdo")).isEqualTo(antes);
    assertThatThrownBy(() -> jdbc.update("UPDATE acuerdo_servicio SET importe = 1"))
        .isInstanceOf(DataAccessException.class)
        .hasMessageContaining("no se modifica");
    assertThatThrownBy(() -> jdbc.update("DELETE FROM acuerdo_servicio"))
        .isInstanceOf(DataAccessException.class);
    assertThatThrownBy(
            () ->
                jdbc.update(
                    """
                    INSERT INTO acuerdo_servicio (id_solicitud_servicio, numero, id_cliente,
                        id_prestador, id_autor, id_aceptante, revision_aceptada, nombre_servicio,
                        importe, moneda, unidad_precio, alcance, fecha_servicio, fecha_propuesta,
                        fecha_aceptacion, motivo, nombre_cliente, nombre_prestador, codigo)
                    SELECT id_solicitud_servicio, 2, id_cliente, id_prestador, id_cliente,
                        id_cliente, 2, nombre_servicio, importe, moneda, unidad_precio, alcance,
                        fecha_servicio, fecha_propuesta, fecha_aceptacion, 'Cambio',
                        nombre_cliente, nombre_prestador, 'MOI-2222-2222-2222'
                    FROM acuerdo_servicio
                    """))
        .hasMessageContaining("ck_acuerdo_servicio_partes");
  }

  @Test
  void elAcuerdoConservaLosNombresDeEseMomentoYNoMuestraSuCodigo() {
    long id = solicitudPendiente();
    contratar(navegador, cliente, id);
    JsonNode antes = detalle(cliente, id).get("acuerdo");

    jdbc.update("UPDATE usuario SET nombre_completo = 'Otro nombre'");
    jdbc.update("UPDATE perfil_prestador SET nombre_publico = 'Otro taller'");

    JsonNode despues = detalle(navegador, id);
    assertThat(despues.get("nombreCliente").asString()).isEqualTo("Otro nombre");
    assertThat(despues.get("nombrePublicoPrestador").asString()).isEqualTo("Otro taller");
    assertThat(despues.get("acuerdo")).isEqualTo(antes);
    assertThat(antes.get("nombreCliente").asString()).isNotBlank().isNotEqualTo("Otro nombre");
    assertThat(antes.get("nombrePrestador").asString()).isNotBlank().isNotEqualTo("Otro taller");
    assertThat(antes.get("motivo").isNull()).isTrue();
    // El código solo sale impreso en la constancia.
    assertThat(despues.toString()).doesNotContain("MOI-").doesNotContain("codigo");
  }

  @Test
  void aceptarUnPrestadorNoModificaLosDemasCasos() {
    NavegadorDePrueba otroPrestador =
        prestadorVerificado("otro.prestador@moica.test", administradora(CORREO_OTRO_ADMIN));
    long primera = solicitudPendiente();
    long segunda =
        idDeSolicitud(enviarSolicitud(cliente, publicarDesde(otroPrestador, "Fugas al día")));
    ofertar(navegador, primera, 0, "800.00");
    ofertar(otroPrestador, segunda, 0, "650.00");

    JsonNode enviadas = json(cliente.get(RUTA_SOLICITUDES + "/enviadas"));
    assertThat(importe(enviadas.get(0).get("oferta"), "importe")).isEqualByComparingTo("650.00");
    assertThat(importe(enviadas.get(1).get("oferta"), "importe")).isEqualByComparingTo("800.00");
    // Ninguno de los dos prestadores llega a la propuesta del otro.
    assertThat(otroPrestador.get(RUTA_SOLICITUDES + "/" + primera).statusCode()).isEqualTo(404);
    assertThat(ofertar(otroPrestador, primera, 1, "1.00").statusCode()).isEqualTo(404);
    JsonNode antes = detalle(otroPrestador, segunda);

    assertThat(aceptar(cliente, primera, 1).statusCode()).isEqualTo(200);

    assertThat(detalle(otroPrestador, segunda)).isEqualTo(antes);
    assertThat(estadoActualEnBase(segunda)).isEqualTo("PENDIENTE");
  }

  @Test
  void unaCuentaRestringidaNoNegociaYNadieContrataConElla() {
    long id = solicitudPendiente();
    ofertar(navegador, id, 0, "800.00");
    restringirCuenta(CORREO);

    assertThat(codigoDeError(pedirContacto(navegador, id))).isEqualTo("CUENTA_RESTRINGIDA");
    assertThat(codigoDeError(aceptar(cliente, id, 1))).isEqualTo("CONTRAPARTE_NO_DISPONIBLE");
    assertThat(filas("acuerdo_servicio")).isZero();
  }

  @Test
  void unTerceroNoNegociaNiSabeQueElCasoExiste() {
    long id = solicitudPendiente();
    ofertar(navegador, id, 0, "800.00");
    pedirContacto(navegador, id);
    long idPeticion =
        detalle(cliente, id).get("peticionContacto").get("idPeticionContacto").asLong();
    NavegadorDePrueba tercero = cuentaAutenticada(CORREO_TERCERO);
    String ruta = RUTA_SOLICITUDES + "/" + id;

    for (HttpResponse<String> intento :
        List.of(
            ofertar(tercero, id, 1, "1.00"),
            aceptar(tercero, id, 1),
            rechazarOferta(tercero, id, 1),
            pedirContacto(tercero, id),
            tercero.post(ruta + "/contacto/" + idPeticion + "/autorizacion", Map.of()))) {
      assertThat(intento.statusCode()).isEqualTo(404);
      assertThat(codigoDeError(intento)).isEqualTo("RECURSO_NO_ENCONTRADO");
    }
    assertThat(ofertar(abrirNavegador(), id, 1, "1.00").statusCode()).isIn(401, 403);
  }

  // --- Contacto previo -----------------------------------------------------

  @Test
  void seOfertaYSeContrataSinHaberConversado() {
    long id = solicitudPendiente();
    ofertar(navegador, id, 0, "800.00");

    assertThat(codigoDeError(leerMensajes(cliente, id))).isEqualTo("CHAT_NO_HABILITADO");
    assertThat(aceptar(cliente, id, 1).statusCode()).isEqualTo(200);
    assertThat(filas("peticion_contacto")).isZero();
    assertThat(leerMensajes(cliente, id).statusCode()).isEqualTo(200);
  }

  @Test
  void elContactoSeAutorizaEnCualquierSentidoYNoContrataNiRevelaMedios() {
    agregarContacto("WhatsApp 8888-8888");
    for (boolean pideElCliente : new boolean[] {true, false}) {
      NavegadorDePrueba pide = pideElCliente ? cliente : navegador;
      NavegadorDePrueba responde = pideElCliente ? navegador : cliente;
      long id = solicitudPendiente();

      assertThat(pedirContacto(pide, id).statusCode()).isEqualTo(200);
      assertThat(codigoDeError(enviarMensaje(pide, id, "Hola"))).isEqualTo("CHAT_NO_HABILITADO");
      assertThat(codigoDeError(responderContacto(pide, id, "autorizacion")))
          .isEqualTo("PETICION_PROPIA");
      assertThat(codigoDeError(pedirContacto(responde, id))).isEqualTo("PETICION_POR_RESPONDER");
      assertThat(responderContacto(responde, id, "autorizacion").statusCode()).isEqualTo(200);

      assertThat(enviarMensaje(pide, id, "¿Qué medidas tiene el tubo?").statusCode())
          .isEqualTo(201);
      assertThat(enviarMensaje(responde, id, "Media pulgada.").statusCode()).isEqualTo(201);
      assertThat(estadoActualEnBase(id)).isEqualTo("PENDIENTE");
      assertThat(filas("acuerdo_servicio")).isZero();
      assertThat(codigoDeError(leerContactos(cliente, id))).isEqualTo("CONTACTOS_NO_REVELADOS");
      assertThat(detalle(cliente, id).toString()).doesNotContain("8888-8888");
    }
  }

  @Test
  void rechazarElContactoNoTocaLaOfertaYNoSePuedeInsistir() {
    long id = solicitudPendiente();
    ofertar(navegador, id, 0, "800.00");
    pedirContacto(navegador, id);
    // Repetir la petición pendiente no abre otra.
    assertThat(pedirContacto(navegador, id).statusCode()).isEqualTo(200);
    JsonNode ofertaAntes = detalle(cliente, id).get("oferta");

    assertThat(responderContacto(cliente, id, "rechazo").statusCode()).isEqualTo(200);
    assertThat(responderContacto(cliente, id, "rechazo").statusCode()).isEqualTo(200);
    assertThat(codigoDeError(responderContacto(cliente, id, "autorizacion")))
        .isEqualTo("PETICION_YA_RESPONDIDA");

    assertThat(detalle(cliente, id).get("oferta")).isEqualTo(ofertaAntes);
    assertThat(detalle(navegador, id).get("puedePedirContacto").asBoolean()).isFalse();
    assertThat(codigoDeError(pedirContacto(navegador, id))).isEqualTo("CONTACTO_RECHAZADO");
    assertThat(filas("peticion_contacto")).isOne();
    // Quien rechazó conserva la iniciativa, y solo su oferta se la devuelve al otro.
    assertThat(detalle(cliente, id).get("puedePedirContacto").asBoolean()).isTrue();
    ofertar(cliente, id, 1, "700.00");
    assertThat(detalle(navegador, id).get("puedePedirContacto").asBoolean()).isTrue();
    assertThat(pedirContacto(navegador, id).statusCode()).isEqualTo(200);
    assertThat(filas("peticion_contacto")).isEqualTo(2);
  }

  @ParameterizedTest
  @ValueSource(booleans = {true, false})
  void trasUnRechazoSoloLaOfertaDeQuienRechazoPermiteVolverAPedirlo(boolean rechazadoElCliente) {
    NavegadorDePrueba rechazado = rechazadoElCliente ? cliente : navegador;
    NavegadorDePrueba quienRechazo = rechazadoElCliente ? navegador : cliente;
    long id = solicitudPendiente();
    ofertar(navegador, id, 0, "800.00");
    // La contraoferta que ya existía al rechazar tampoco cuenta: es anterior.
    ofertar(cliente, id, 1, "700.00");
    pedirContacto(rechazado, id);
    responderContacto(quienRechazo, id, "rechazo");
    comprobarQueNoPuedeInsistir(rechazado, id);

    // Lo que cambie quien fue rechazado no cuenta, por mucho que cambie.
    int revision = 2;
    for (String importe : List.of("750.00", "5000.00", "90000.00")) {
      dejarPasarLaEspera();
      assertThat(ofertar(rechazado, id, revision++, importe).statusCode()).isEqualTo(200);
      comprobarQueNoPuedeInsistir(rechazado, id);
    }
    // Responder que no a la oferta tampoco es ofertar.
    assertThat(rechazarOferta(quienRechazo, id, revision).statusCode()).isEqualTo(200);
    comprobarQueNoPuedeInsistir(rechazado, id);
    assertThat(detalle(quienRechazo, id).get("puedePedirContacto").asBoolean()).isTrue();
    assertThat(filas("peticion_contacto")).isOne();

    assertThat(ofertar(quienRechazo, id, revision++, "810.00").statusCode()).isEqualTo(200);
    // Un cambio propio posterior no le quita el permiso que la otra persona ya le devolvió.
    assertThat(ofertar(rechazado, id, revision, "790.00").statusCode()).isEqualTo(200);
    assertThat(detalle(rechazado, id).get("puedePedirContacto").asBoolean()).isTrue();
    assertThat(pedirContacto(rechazado, id).statusCode()).isEqualTo(200);

    // Otro rechazo vuelve a cerrar: aquella contraoferta ya quedó atrás.
    responderContacto(quienRechazo, id, "rechazo");
    comprobarQueNoPuedeInsistir(rechazado, id);
  }

  @Test
  void sinOfertaPreviaElPrestadorRechazadoEsperaLaContraofertaDelCliente() {
    long id = solicitudPendiente();
    pedirContacto(navegador, id);
    responderContacto(cliente, id, "rechazo");
    comprobarQueNoPuedeInsistir(navegador, id);

    // Su propia primera oferta es un cambio propio.
    ofertar(navegador, id, 0, "800.00");
    comprobarQueNoPuedeInsistir(navegador, id);

    ofertar(cliente, id, 1, "700.00");
    assertThat(pedirContacto(navegador, id).statusCode()).isEqualTo(200);
  }

  @Test
  void sinOfertaPreviaElClienteRechazadoEsperaLaPrimeraOfertaDelPrestador() {
    long id = solicitudPendiente();
    pedirContacto(cliente, id);
    responderContacto(navegador, id, "rechazo");
    comprobarQueNoPuedeInsistir(cliente, id);

    ofertar(navegador, id, 0, "800.00");
    assertThat(detalle(cliente, id).get("puedePedirContacto").asBoolean()).isTrue();
    assertThat(pedirContacto(cliente, id).statusCode()).isEqualTo(200);
  }

  @Test
  void siLosDosFueronRechazadosCadaUnoEsperaLaOfertaDelOtro() {
    long id = solicitudPendiente();
    pedirContacto(cliente, id);
    responderContacto(navegador, id, "rechazo");
    pedirContacto(navegador, id);
    responderContacto(cliente, id, "rechazo");
    comprobarQueNoPuedeInsistir(cliente, id);
    comprobarQueNoPuedeInsistir(navegador, id);

    ofertar(navegador, id, 0, "800.00");
    comprobarQueNoPuedeInsistir(navegador, id);
    assertThat(detalle(cliente, id).get("puedePedirContacto").asBoolean()).isTrue();

    ofertar(cliente, id, 1, "700.00");
    assertThat(detalle(navegador, id).get("puedePedirContacto").asBoolean()).isTrue();
  }

  @Test
  void contratarAbreElChatAunqueSeHubieraRechazadoElContacto() {
    long id = solicitudPendiente();
    pedirContacto(cliente, id);
    responderContacto(navegador, id, "rechazo");
    contratar(navegador, cliente, id);

    assertThat(enviarMensaje(cliente, id, "Te espero.").statusCode()).isEqualTo(201);
  }

  @Test
  void cerrarElCasoDejaElChatPrevioEnSoloLecturaYLaPeticionSinEfecto() {
    long conChat = solicitudPendiente();
    pedirContacto(cliente, conChat);
    responderContacto(navegador, conChat, "autorizacion");
    enviarMensaje(cliente, conChat, "¿Podés mañana?");
    long sinResponder = solicitudPendiente();
    pedirContacto(cliente, sinResponder);
    cancelar(cliente, conChat);
    cancelar(cliente, sinResponder);

    assertThat(contenidosDe(leerMensajes(navegador, conChat))).containsExactly("¿Podés mañana?");
    assertThat(codigoDeError(enviarMensaje(navegador, conChat, "Sí")))
        .isEqualTo("CHAT_SOLO_LECTURA");
    assertThat(codigoDeError(leerContactos(cliente, conChat))).isEqualTo("CONTACTOS_NO_REVELADOS");
    assertThat(codigoDeError(responderContacto(navegador, sinResponder, "autorizacion")))
        .isEqualTo("TRANSICION_NO_PERMITIDA");
    assertThat(codigoDeError(leerMensajes(cliente, sinResponder))).isEqualTo("CHAT_NO_HABILITADO");
  }

  // --- Preferencia única del perfil ----------------------------------------

  @Test
  void losMediosExternosSonPrivadosSalvoQueElPrestadorElijaPublicarlos() {
    agregarContacto("WhatsApp 8888-8888");
    long id = solicitudPendiente();
    String perfil = RUTA_PRESTADORES_PUBLICOS + "/" + idDeCuenta(CORREO);
    NavegadorDePrueba visitante = abrirNavegador();
    NavegadorDePrueba tercero = cuentaAutenticada(CORREO_TERCERO);

    assertThat(json(visitante.get(perfil)).get("contactos").isNull()).isTrue();

    assertThat(elegirVisibilidad("SIEMPRE").statusCode()).isEqualTo(200);
    // Publicarlos y no tener ninguno no es lo mismo que tenerlos privados.
    NavegadorDePrueba sinContactos =
        prestadorVerificado("sin@moica.test", administradora(CORREO_OTRO_ADMIN));
    assertThat(
            sinContactos
                .put("/api/prestador/visibilidad-contactos", Map.of("visibilidad", "SIEMPRE"))
                .statusCode())
        .isEqualTo(200);
    JsonNode vacios =
        json(visitante.get(RUTA_PRESTADORES_PUBLICOS + "/" + idDeCuenta("sin@moica.test")))
            .get("contactos");
    assertThat(vacios.isArray() && vacios.isEmpty()).isTrue();
    for (NavegadorDePrueba quien : new NavegadorDePrueba[] {visitante, tercero, cliente}) {
      assertThat(quien.get(perfil).body()).contains("8888-8888");
    }
    // La búsqueda y el detalle del servicio siguen sin llevarlos.
    assertThat(visitante.get(RUTA_SERVICIOS_PUBLICOS).body()).doesNotContain("8888-8888");
    assertThat(visitante.get(RUTA_SERVICIOS_PUBLICOS + "/" + idServicio).body())
        .doesNotContain("8888-8888");

    assertThat(elegirVisibilidad("TRAS_CONTRATAR").statusCode()).isEqualTo(200);
    for (NavegadorDePrueba quien : new NavegadorDePrueba[] {visitante, tercero, cliente}) {
      assertThat(quien.get(perfil).body()).doesNotContain("8888-8888");
    }
    contratar(navegador, cliente, id);
    assertThat(leerContactos(cliente, id).body()).contains("8888-8888");
    assertThat(visitante.get(perfil).body()).doesNotContain("8888-8888");
  }

  @Test
  void loQueNoSeVeNoEsUnaOfertaNuevaYNingunCambioPropioPermiteInsistir() {
    long id = solicitudPendiente();
    // Los caracteres que unen un emoji también son invisibles y se guardan intactos.
    String alcance = "Visita de la familia \uD83D\uDC68\u200D\uD83D\uDC69\u200D\uD83D\uDC67";
    ofertar(navegador, id, conAlcance(0, alcance));
    pedirContacto(navegador, id);
    responderContacto(cliente, id, "rechazo");
    JsonNode rechazada = detalle(cliente, id).get("oferta");
    assertThat(rechazada.get("alcance").asString()).isEqualTo(alcance);
    dejarPasarLaEspera();

    for (String disfrazado :
        List.of(alcance + "\u200B", "Vi\u00ADsita" + alcance.substring(6), alcance + "\uFE0F")) {
      assertThat(codigoDeError(ofertar(navegador, id, conAlcance(1, disfrazado))))
          .isEqualTo("OFERTA_SIN_CAMBIOS");
    }
    assertThat(detalle(cliente, id).get("oferta").get("revision").asInt()).isOne();
    assertThat(codigoDeError(pedirContacto(navegador, id))).isEqualTo("CONTACTO_RECHAZADO");
    assertThat(detalle(cliente, id).get("puedePedirContacto").asBoolean()).isTrue();

    // Un centavo, un minuto o una palabra sí son otra oferta, y conservan la espera entre ellas.
    Map<String, Object> unCentavo = conAlcance(1, alcance);
    unCentavo.put("importe", new BigDecimal("800.01"));
    Map<String, Object> unMinuto = new HashMap<>(unCentavo);
    unMinuto.put("revisionVista", 2);
    unMinuto.put("fechaServicio", HORARIO.plusMinutes(1).toString());
    Map<String, Object> unaPalabra = new HashMap<>(unMinuto);
    unaPalabra.put("revisionVista", 3);
    unaPalabra.put("alcance", alcance + " y sellado");
    for (Map<String, Object> distinta : List.of(unCentavo, unMinuto, unaPalabra)) {
      assertThat(ofertar(navegador, id, distinta).statusCode()).isEqualTo(200);
      Map<String, Object> seguida = new HashMap<>(distinta);
      seguida.put("revisionVista", (int) distinta.get("revisionVista") + 1);
      seguida.put("importe", new BigDecimal("900.00"));
      assertThat(codigoDeError(ofertar(navegador, id, seguida))).isEqualTo("OFERTAS_MUY_SEGUIDAS");
      dejarPasarLaEspera();
      comprobarQueNoPuedeInsistir(navegador, id);
    }
    ofertar(cliente, id, 4, "700.00");
    assertThat(pedirContacto(navegador, id).statusCode()).isEqualTo(200);
  }

  @Test
  void unAlcanceQueNoSeVeEsUnAlcanceVacio() {
    HttpResponse<String> respuesta =
        ofertar(navegador, solicitudPendiente(), conAlcance(0, " \u200B\u2800\uFE0F "));

    assertThat(respuesta.statusCode()).isEqualTo(400);
    assertThat(respuesta.body()).contains("Escribí qué incluye el trabajo.");
  }

  @Test
  void unTotalEnormeSaleComoTextoConTodasSusCifras() {
    long id = solicitudPendiente();
    Map<String, Object> enorme = oferta(0, "9999999999.99");
    enorme.put("unidadPrecio", "METRO_CUADRADO");
    enorme.put("cantidad", new BigDecimal("1234567.89"));

    JsonNode ofertada = json(ofertar(navegador, id, enorme)).get("oferta").get("total");
    JsonNode acordada = json(aceptar(cliente, id, 1)).get("acuerdo").get("total");

    assertThat(List.of(ofertada, acordada))
        .allSatisfy(
            total -> {
              assertThat(total.isString()).isTrue();
              assertThat(total.asString()).isEqualTo("12345678899987654.32");
            });
  }

  /** Lo que se anuncia y lo que el servidor permite: ninguna de las dos deja insistir. */
  private void comprobarQueNoPuedeInsistir(NavegadorDePrueba desde, long idSolicitud) {
    int antes = filas("peticion_contacto");
    assertThat(detalle(desde, idSolicitud).get("puedePedirContacto").asBoolean()).isFalse();
    assertThat(codigoDeError(pedirContacto(desde, idSolicitud))).isEqualTo("CONTACTO_RECHAZADO");
    assertThat(filas("peticion_contacto")).isEqualTo(antes);
  }

  private Map<String, Object> conAlcance(int revisionVista, String alcance) {
    Map<String, Object> cuerpo = oferta(revisionVista, "800.00");
    cuerpo.put("alcance", alcance);
    return cuerpo;
  }

  private void dejarPasarLaEspera() {
    jdbc.update("UPDATE oferta_solicitud SET fecha_propuesta = fecha_propuesta - INTERVAL '1 day'");
  }

  private HttpResponse<String> elegirVisibilidad(String visibilidad) {
    return navegador.put(
        "/api/prestador/visibilidad-contactos", Map.of("visibilidad", visibilidad));
  }

  private HttpResponse<String> rechazarOferta(
      NavegadorDePrueba desde, long idSolicitud, int revision) {
    return desde.post(
        RUTA_SOLICITUDES + "/" + idSolicitud + "/oferta/rechazo", Map.of("revision", revision));
  }

  private JsonNode detalle(NavegadorDePrueba desde, long idSolicitud) {
    return json(desde.get(RUTA_SOLICITUDES + "/" + idSolicitud));
  }

  private static BigDecimal importe(JsonNode datos, String campo) {
    return new BigDecimal(datos.get(campo).asString());
  }

  /** Cambia el precio del anuncio por SQL: el heredado sin modalidad ya no se puede crear. */
  private void publicarPrecio(String importe, String modalidad, String unidad, Boolean negociable) {
    jdbc.update(
        """
        UPDATE servicio_publicado
        SET precio_referencia = ?, modalidad_precio = ?, unidad_precio = ?, precio_negociable = ?
        WHERE id_servicio_publicado = ?
        """,
        importe == null ? null : new BigDecimal(importe),
        modalidad,
        unidad,
        negociable,
        idServicio);
  }

  private int filas(String tabla) {
    Integer total = jdbc.queryForObject("SELECT count(*) FROM " + tabla, Integer.class);
    assertThat(total).isNotNull();
    return total;
  }
}
