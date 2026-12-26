package com.moica.solicitud;

import static org.assertj.core.api.Assertions.assertThat;

import com.moica.NavegadorDePrueba;
import java.net.http.HttpResponse;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/**
 * El ciclo de una solicitud de servicio, contra PostgreSQL real.
 *
 * <p>Cubre el envío válido, los rechazos de elegibilidad, la lectura de participantes, el 404 de un
 * tercero, todas las transiciones y el trato de cuentas restringidas o suspendidas.
 */
class SolicitudServicioIT extends EscenarioDeSolicitud {

  private NavegadorDePrueba cliente;
  private long idServicio;

  @BeforeEach
  void prepararSolicitud() {
    idServicio = publicarServicioActivo();
    cliente = clienteAutenticado();
  }

  @Test
  void enviaUnaSolicitudValidaYRegistraElCambioInicial() {
    HttpResponse<String> respuesta = enviarSolicitud(cliente, idServicio);
    JsonNode cuerpo = json(respuesta);
    long id = cuerpo.get("idSolicitudServicio").asLong();

    assertThat(cuerpo.get("estadoActual").asString()).isEqualTo("PENDIENTE");
    assertThat(cuerpo.get("idServicioPublicado").asLong()).isEqualTo(idServicio);
    assertThat(cuerpo.get("descripcionNecesidad").asString()).contains("lavamanos");
    assertThat(cuerpo.get("indicacionUbicacion").asString()).contains("UCA");
    assertThat(cuerpo.get("fechaPreferida").asString()).isEqualTo("2026-09-15");
    assertThat(cuerpo.get("historial")).hasSize(1);
    assertThat(cuerpo.get("historial").get(0).get("estadoAnterior").isNull()).isTrue();
    assertThat(cuerpo.get("historial").get(0).get("estadoNuevo").asString()).isEqualTo("PENDIENTE");
    assertThat(cuerpo.toString()).doesNotContain("correoElectronico");
    assertThat(cuerpo.toString()).doesNotContain("@moica.test");

    assertThat(estadoActualEnBase(id)).isEqualTo("PENDIENTE");
    assertThat(ultimoEstadoDelHistorial(id)).isEqualTo("PENDIENTE");
    assertThat(cambiosRegistrados(id)).isEqualTo(1);
  }

  @Test
  void rechazaSolicitarElServicioPropio() {
    HttpResponse<String> respuesta =
        navegador.post(RUTA_SOLICITUDES, pedidoDeSolicitud(idServicio));

    assertThat(respuesta.statusCode()).isEqualTo(HttpStatus.CONFLICT.value());
    assertThat(codigoDeError(respuesta)).isEqualTo("SERVICIO_PROPIO");
  }

  @Test
  void rechazaUnServicioInactivo() {
    assertThat(desactivar(idServicio).statusCode()).isEqualTo(HttpStatus.OK.value());

    HttpResponse<String> respuesta = cliente.post(RUTA_SOLICITUDES, pedidoDeSolicitud(idServicio));

    assertThat(respuesta.statusCode()).isEqualTo(HttpStatus.CONFLICT.value());
    assertThat(codigoDeError(respuesta)).isEqualTo("SERVICIO_INACTIVO");
  }

  @Test
  void rechazaUnPrestadorNoDisponible() {
    dejarDisponible("NO_DISPONIBLE");

    HttpResponse<String> respuesta = cliente.post(RUTA_SOLICITUDES, pedidoDeSolicitud(idServicio));

    assertThat(respuesta.statusCode()).isEqualTo(HttpStatus.CONFLICT.value());
    assertThat(codigoDeError(respuesta)).isEqualTo("PRESTADOR_NO_DISPONIBLE");
  }

  @Test
  void rechazaUnPerfilSinVerificacionBasica() {
    NavegadorDePrueba sinBasica = cuentaAutenticada("sin.basica@moica.test");
    assertThat(sinBasica.post(RUTA_PERFIL, solicitudDePerfil()).statusCode())
        .isEqualTo(HttpStatus.CREATED.value());
    long idServicioAjeno = insertarServicioActivoDe("sin.basica@moica.test");

    HttpResponse<String> respuesta =
        cliente.post(RUTA_SOLICITUDES, pedidoDeSolicitud(idServicioAjeno));

    assertThat(respuesta.statusCode()).isEqualTo(HttpStatus.CONFLICT.value());
    assertThat(codigoDeError(respuesta)).isEqualTo("VERIFICACION_BASICA_REQUERIDA");
  }

  @Test
  void rechazaUnaCuentaSolicitanteQueNoEstaActiva() {
    restringirCuenta(CORREO_CLIENTE);

    HttpResponse<String> respuesta = cliente.post(RUTA_SOLICITUDES, pedidoDeSolicitud(idServicio));

    assertThat(respuesta.statusCode()).isEqualTo(HttpStatus.FORBIDDEN.value());
    assertThat(codigoDeError(respuesta)).isEqualTo("CUENTA_RESTRINGIDA");
  }

  @Test
  void rechazaUnMunicipioQueNoEstaDisponible() {
    Map<String, Object> pedido = pedidoDeSolicitud(idServicio);
    pedido.put("idMunicipio", municipioDeDepartamentoNoHabilitado());

    HttpResponse<String> respuesta = cliente.post(RUTA_SOLICITUDES, pedido);

    assertThat(respuesta.statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value());
    assertThat(codigoDeError(respuesta)).isEqualTo("MUNICIPIO_NO_DISPONIBLE");
  }

  @Test
  void losDosParticipantesLeenYUnTerceroRecibe404() {
    long id = idDeSolicitud(enviarSolicitud(cliente, idServicio));

    HttpResponse<String> delCliente = cliente.get(RUTA_SOLICITUDES + "/" + id);
    HttpResponse<String> delPrestador = navegador.get(RUTA_SOLICITUDES + "/" + id);
    assertThat(delCliente.statusCode()).isEqualTo(HttpStatus.OK.value());
    assertThat(delPrestador.statusCode()).isEqualTo(HttpStatus.OK.value());
    assertThat(json(delCliente).get("indicacionUbicacion").asString()).contains("portón verde");

    NavegadorDePrueba tercero = cuentaAutenticada(CORREO_TERCERO);
    HttpResponse<String> ajena = tercero.get(RUTA_SOLICITUDES + "/" + id);
    assertThat(ajena.statusCode()).isEqualTo(HttpStatus.NOT_FOUND.value());
    assertThat(codigoDeError(ajena)).isEqualTo("RECURSO_NO_ENCONTRADO");
  }

  @Test
  void lasBandejasSepararanEnviadasYRecibidas() {
    long id = idDeSolicitud(enviarSolicitud(cliente, idServicio));

    JsonNode enviadas = json(cliente.get(RUTA_SOLICITUDES + "/enviadas"));
    JsonNode recibidas = json(navegador.get(RUTA_SOLICITUDES + "/recibidas"));
    JsonNode enviadasDelPrestador = json(navegador.get(RUTA_SOLICITUDES + "/enviadas"));
    JsonNode recibidasDelCliente = json(cliente.get(RUTA_SOLICITUDES + "/recibidas"));

    assertThat(enviadas).hasSize(1);
    assertThat(enviadas.get(0).get("idSolicitudServicio").asLong()).isEqualTo(id);
    assertThat(recibidas).hasSize(1);
    assertThat(recibidas.get(0).get("idSolicitudServicio").asLong()).isEqualTo(id);
    assertThat(enviadasDelPrestador).isEmpty();
    assertThat(recibidasDelCliente).isEmpty();
  }

  @Test
  void unaPendienteSeContrataOSeRechaza() {
    long aceptada = idDeSolicitud(enviarSolicitud(cliente, idServicio));
    assertThat(contratar(navegador, cliente, aceptada).statusCode())
        .isEqualTo(HttpStatus.OK.value());
    assertThat(estadoActualEnBase(aceptada)).isEqualTo("ACEPTADA");
    assertThat(ultimoEstadoDelHistorial(aceptada)).isEqualTo("ACEPTADA");
    assertThat(cambiosRegistrados(aceptada)).isEqualTo(2);

    long rechazada = idDeSolicitud(enviarSolicitud(cliente, idServicio));
    assertThat(rechazar(navegador, rechazada).statusCode()).isEqualTo(HttpStatus.OK.value());
    assertThat(estadoActualEnBase(rechazada)).isEqualTo("RECHAZADA");
    assertThat(ultimoEstadoDelHistorial(rechazada)).isEqualTo("RECHAZADA");
  }

  @Test
  void revocarExigeRolYSegundoFactorSinTocarLaPendiente() {
    long pendiente = idDeSolicitud(enviarSolicitud(cliente, idServicio));
    NavegadorDePrueba admin = abrirNavegador();
    registrar(admin, CORREO_OTRO_ADMIN, CLAVE);
    darRolAdministrativo(CORREO_OTRO_ADMIN);
    iniciarSesion(admin, CORREO_OTRO_ADMIN, CLAVE);
    activarSegundoFactor(cliente);
    assertThat(revocarBasica(cliente).statusCode()).isEqualTo(403);
    assertThat(revocarBasica(admin).statusCode()).isEqualTo(403);
    assertThat(estadoDeLaSolicitud(basica)).isEqualTo("APROBADA");
    assertThat(estadoActualEnBase(pendiente)).isEqualTo("PENDIENTE");
    assertThat(cambiosRegistrados(pendiente)).isOne();
  }

  @Test
  void revocarLaBasicaCancelaSoloLasRecibidasPendientes() {
    NavegadorDePrueba revisor = administradora(CORREO_OTRO_ADMIN);
    long idRevisor = idDe(CORREO_OTRO_ADMIN);
    jdbc.update(
        "UPDATE usuario SET nombre_completo = 'Revisora Privada' WHERE id_usuario = ?", idRevisor);
    long aceptada = idDeSolicitud(enviarSolicitud(cliente, idServicio));
    assertThat(contratar(navegador, cliente, aceptada).statusCode()).isEqualTo(200);
    long pendiente = idDeSolicitud(enviarSolicitud(cliente, idServicio));
    long segundoServicio = idDe(crearServicio("Reparación de tuberías"));
    assertThat(activar(segundoServicio).statusCode()).isEqualTo(200);
    long otra = idDeSolicitud(enviarSolicitud(cuentaAutenticada(CORREO_TERCERO), segundoServicio));

    assertThat(cancelar(revisor, pendiente).statusCode()).isEqualTo(404);
    assertThat(revocarBasica(revisor).statusCode()).isEqualTo(200);
    assertThat(nivelDelPerfil()).isEqualTo("SIN_VERIFICAR");
    for (long id : new long[] {pendiente, otra}) {
      assertThat(estadoActualEnBase(id)).isEqualTo("CANCELADA");
      assertThat(cambiosRegistrados(id)).isEqualTo(2);
      assertThat(
              jdbc.queryForObject(
                  """
                  SELECT count(*) FROM cambio_estado_solicitud c
                  JOIN solicitud_verificacion_prestador v ON v.id_solicitud_verificacion = ?
                  WHERE c.id_solicitud_servicio = ? AND c.por_revocacion_basica
                    AND c.id_actor = ? AND c.id_actor = v.id_administrador_revisor
                    AND c.fecha_cambio = v.fecha_resolucion
                    AND v.observacion_resolucion = 'Nota privada del expediente'
                    AND c.motivo = 'El prestador dejó de tener la verificación básica.'
                  """,
                  Integer.class,
                  basica,
                  id,
                  idRevisor))
          .isOne();
    }

    for (NavegadorDePrueba parte : new NavegadorDePrueba[] {cliente, navegador}) {
      HttpResponse<String> detalle = parte.get(RUTA_SOLICITUDES + "/" + pendiente);
      assertThat(detalle.body())
          .doesNotContain("Revisora Privada", "Nota privada", "idAdministrador");
      JsonNode historial = json(detalle).get("historial");
      assertThat(historial).hasSize(2);
      assertThat(historial.get(0).get("idActor").asLong()).isEqualTo(idDe(CORREO_CLIENTE));
      assertThat(historial.get(0).get("nombreActor").asString()).isNotBlank();
      assertThat(historial.get(0).get("porRevocacionBasica").asBoolean()).isFalse();
      JsonNode cambio = historial.get(1);
      assertThat(cambio.get("porRevocacionBasica").asBoolean()).isTrue();
      assertThat(cambio.get("idActor").isNull()).isTrue();
      assertThat(cambio.get("nombreActor").isNull()).isTrue();
      assertThat(cambio.get("motivo").asString())
          .isEqualTo("El prestador dejó de tener la verificación básica.");
    }

    for (HttpResponse<String> intento :
        List.of(
            aceptar(cliente, pendiente, 1),
            rechazar(navegador, pendiente),
            cancelar(cliente, pendiente))) {
      assertThat(intento.statusCode()).isEqualTo(409);
      assertThat(codigoDeError(intento)).isEqualTo("TRANSICION_NO_PERMITIDA");
    }
    assertThat(estadoActualEnBase(aceptada)).isEqualTo("ACEPTADA");
    assertThat(completar(navegador, aceptada).statusCode()).isEqualTo(200);
    aprobarBasica(revisor);
    assertThat(estadoActualEnBase(pendiente)).isEqualTo("CANCELADA");
    assertThat(cambiosRegistrados(pendiente)).isEqualTo(2);
  }

  @Test
  void revocarNoTocaLasSolicitudesEnviadasAOtroPrestador() {
    NavegadorDePrueba otro = cuentaAutenticada(CORREO_TERCERO);
    assertThat(otro.post(RUTA_PERFIL, solicitudDePerfil()).statusCode()).isEqualTo(201);
    jdbc.update(
        "UPDATE perfil_prestador SET nivel_verificacion = 'VERIFICADO_BASICO' WHERE id_prestador = ?",
        idDe(CORREO_TERCERO));
    long ajeno = insertarServicioActivoDe(CORREO_TERCERO);
    long enviada = idDeSolicitud(enviarSolicitud(navegador, ajeno));
    long ajena = idDeSolicitud(enviarSolicitud(cliente, ajeno));
    assertThat(revocarBasica(administradora(CORREO_OTRO_ADMIN)).statusCode()).isEqualTo(200);
    for (long id : new long[] {enviada, ajena}) {
      assertThat(estadoActualEnBase(id)).isEqualTo("PENDIENTE");
      assertThat(cambiosRegistrados(id)).isOne();
    }
  }

  @Test
  void revocarSoloLaProfesionalPermiteContratar() {
    NavegadorDePrueba admin = administradora(CORREO_OTRO_ADMIN);
    long id = idDeSolicitud(enviarSolicitud(cliente, idServicio));
    long profesional =
        json(enviarExpediente("PROFESIONAL", certificado()))
            .get("idSolicitudVerificacion")
            .asLong();
    String ruta = RUTA_REVISION + "/" + profesional;
    assertThat(admin.post(ruta + "/toma", Map.of()).statusCode()).isEqualTo(200);
    assertThat(admin.post(ruta + "/aprobacion", Map.of()).statusCode()).isEqualTo(200);
    assertThat(admin.post(ruta + "/revocacion", Map.of("observacion", "Nota privada")).statusCode())
        .isEqualTo(200);
    assertThat(nivelDelPerfil()).isEqualTo("VERIFICADO_BASICO");
    assertThat(cambiosRegistrados(id)).isOne();
    assertThat(contratar(navegador, cliente, id).statusCode()).isEqualTo(200);
  }

  @Test
  void unaPendienteAntiguaSinBasicaNoPuedeAceptarse() {
    long id = idDeSolicitud(enviarSolicitud(cliente, idServicio));
    assertThat(ofertar(navegador, id, 0, "750.00").statusCode()).isEqualTo(200);
    jdbc.update(
        "UPDATE perfil_prestador SET nivel_verificacion = 'SIN_VERIFICAR' WHERE id_prestador = ?",
        idDe(CORREO));
    HttpResponse<String> intento = aceptar(cliente, id, 1);
    assertThat(intento.statusCode()).isEqualTo(409);
    assertThat(codigoDeError(intento)).isEqualTo("VERIFICACION_BASICA_REQUERIDA");
    assertThat(cambiosRegistrados(id)).isOne();
  }

  @Test
  void siFallaElSegundoCambioSeRevierteTambienLaRevocacion() {
    long primera = idDeSolicitud(enviarSolicitud(cliente, idServicio));
    long segunda = idDeSolicitud(enviarSolicitud(cliente, idServicio));
    NavegadorDePrueba admin = administradora(CORREO_OTRO_ADMIN);
    jdbc.execute(
        "ALTER TABLE cambio_estado_solicitud ADD CONSTRAINT ck_fallo_prueba CHECK (NOT por_revocacion_basica OR id_solicitud_servicio <> "
            + segunda
            + ")");
    try {
      assertThat(revocarBasica(admin).statusCode()).isEqualTo(500);
      assertThat(estadoDeLaSolicitud(basica)).isEqualTo("APROBADA");
      assertThat(nivelDelPerfil()).isEqualTo("VERIFICADO_BASICO");
      for (long id : new long[] {primera, segunda}) {
        assertThat(estadoActualEnBase(id)).isEqualTo("PENDIENTE");
        assertThat(cambiosRegistrados(id)).isOne();
      }
    } finally {
      jdbc.execute("ALTER TABLE cambio_estado_solicitud DROP CONSTRAINT ck_fallo_prueba");
    }
  }

  @Test
  void elClienteCancelaUnaPendienteSinMotivo() {
    long id = idDeSolicitud(enviarSolicitud(cliente, idServicio));

    assertThat(cancelar(cliente, id).statusCode()).isEqualTo(HttpStatus.OK.value());
    assertThat(estadoActualEnBase(id)).isEqualTo("CANCELADA");
    assertThat(ultimoEstadoDelHistorial(id)).isEqualTo("CANCELADA");
  }

  @Test
  void cualquieraDeLosDosCancelaUnaAceptadaConMotivoYElPrestadorLaCompleta() {
    long paraCancelar = idDeSolicitud(enviarSolicitud(cliente, idServicio));
    assertThat(contratar(navegador, cliente, paraCancelar).statusCode())
        .isEqualTo(HttpStatus.OK.value());
    HttpResponse<String> cancelacion =
        cancelarConMotivo(cliente, paraCancelar, "Ya no necesito la visita.");
    assertThat(cancelacion.statusCode()).isEqualTo(HttpStatus.OK.value());
    assertThat(json(cancelacion).get("historial").get(2).get("motivo").asString())
        .isEqualTo("Ya no necesito la visita.");
    assertThat(estadoActualEnBase(paraCancelar)).isEqualTo("CANCELADA");

    long paraCompletar = idDeSolicitud(enviarSolicitud(cliente, idServicio));
    assertThat(contratar(navegador, cliente, paraCompletar).statusCode())
        .isEqualTo(HttpStatus.OK.value());
    HttpResponse<String> delPrestador =
        cancelarConMotivo(navegador, paraCompletar, "No podré asistir esa fecha.");
    assertThat(delPrestador.statusCode()).isEqualTo(HttpStatus.OK.value());
    assertThat(estadoActualEnBase(paraCompletar)).isEqualTo("CANCELADA");

    long completada = idDeSolicitud(enviarSolicitud(cliente, idServicio));
    assertThat(contratar(navegador, cliente, completada).statusCode())
        .isEqualTo(HttpStatus.OK.value());
    assertThat(completar(navegador, completada).statusCode()).isEqualTo(HttpStatus.OK.value());
    assertThat(estadoActualEnBase(completada)).isEqualTo("COMPLETADA");
    assertThat(ultimoEstadoDelHistorial(completada)).isEqualTo("COMPLETADA");
    assertThat(cambiosRegistrados(completada)).isEqualTo(3);
  }

  @Test
  void elActorIncorrectoNoCambiaElEstado() {
    long id = idDeSolicitud(enviarSolicitud(cliente, idServicio));

    assertThat(codigoDeError(ofertar(cliente, id, 0, "750.00"))).isEqualTo("SIN_OFERTA");
    assertThat(codigoDeError(aceptar(cliente, id, 1))).isEqualTo("SIN_OFERTA");
    assertThat(codigoDeError(aceptar(navegador, id, 1))).isEqualTo("SIN_OFERTA");
    assertThat(codigoDeError(rechazar(cliente, id))).isEqualTo("TRANSICION_NO_PERMITIDA");
    assertThat(codigoDeError(cancelar(navegador, id))).isEqualTo("TRANSICION_NO_PERMITIDA");
    assertThat(estadoActualEnBase(id)).isEqualTo("PENDIENTE");
  }

  @Test
  void unEstadoIncorrectoYUnMotivoAusenteSeRechazan() {
    long id = idDeSolicitud(enviarSolicitud(cliente, idServicio));
    assertThat(contratar(navegador, cliente, id).statusCode()).isEqualTo(HttpStatus.OK.value());

    assertThat(codigoDeError(aceptar(navegador, id, 1))).isEqualTo("TRANSICION_NO_PERMITIDA");
    assertThat(codigoDeError(rechazar(navegador, id))).isEqualTo("TRANSICION_NO_PERMITIDA");

    HttpResponse<String> sinMotivo = cancelar(cliente, id);
    assertThat(sinMotivo.statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value());
    assertThat(codigoDeError(sinMotivo)).isEqualTo("MOTIVO_OBLIGATORIO");

    HttpResponse<String> enBlanco = cancelarConMotivo(cliente, id, "   ");
    assertThat(enBlanco.statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value());
    assertThat(codigoDeError(enBlanco)).isEqualTo("MOTIVO_OBLIGATORIO");
    assertThat(estadoActualEnBase(id)).isEqualTo("ACEPTADA");
  }

  @Test
  void losEstadosDefinitivosNoSeReabren() {
    long rechazada = idDeSolicitud(enviarSolicitud(cliente, idServicio));
    assertThat(rechazar(navegador, rechazada).statusCode()).isEqualTo(HttpStatus.OK.value());
    assertThat(codigoDeError(aceptar(cliente, rechazada, 1))).isEqualTo("TRANSICION_NO_PERMITIDA");
    assertThat(codigoDeError(cancelar(cliente, rechazada))).isEqualTo("TRANSICION_NO_PERMITIDA");
    assertThat(codigoDeError(completar(navegador, rechazada))).isEqualTo("TRANSICION_NO_PERMITIDA");

    long cancelada = idDeSolicitud(enviarSolicitud(cliente, idServicio));
    assertThat(cancelar(cliente, cancelada).statusCode()).isEqualTo(HttpStatus.OK.value());
    assertThat(codigoDeError(aceptar(cliente, cancelada, 1))).isEqualTo("TRANSICION_NO_PERMITIDA");

    long completada = idDeSolicitud(enviarSolicitud(cliente, idServicio));
    assertThat(contratar(navegador, cliente, completada).statusCode())
        .isEqualTo(HttpStatus.OK.value());
    assertThat(completar(navegador, completada).statusCode()).isEqualTo(HttpStatus.OK.value());
    assertThat(codigoDeError(cancelarConMotivo(cliente, completada, "Tarde")))
        .isEqualTo("TRANSICION_NO_PERMITIDA");
  }

  @Test
  void unaCuentaRestringidaConsultaYCancelaPeroNoCreaNiOfertaNiRechazaNiCompleta() {
    long pendiente = idDeSolicitud(enviarSolicitud(cliente, idServicio));
    long aceptada = idDeSolicitud(enviarSolicitud(cliente, idServicio));
    assertThat(contratar(navegador, cliente, aceptada).statusCode())
        .isEqualTo(HttpStatus.OK.value());

    restringirCuenta(CORREO_CLIENTE);
    assertThat(cliente.get(RUTA_SOLICITUDES + "/enviadas").statusCode())
        .isEqualTo(HttpStatus.OK.value());
    assertThat(cliente.get(RUTA_SOLICITUDES + "/" + pendiente).statusCode())
        .isEqualTo(HttpStatus.OK.value());
    assertThat(codigoDeError(cliente.post(RUTA_SOLICITUDES, pedidoDeSolicitud(idServicio))))
        .isEqualTo("CUENTA_RESTRINGIDA");
    assertThat(cancelar(cliente, pendiente).statusCode()).isEqualTo(HttpStatus.OK.value());
    assertThat(cancelarConMotivo(cliente, aceptada, "La cuenta quedó restringida.").statusCode())
        .isEqualTo(HttpStatus.OK.value());

    NavegadorDePrueba otroCliente = cuentaAutenticada("otro.cliente@moica.test");
    long paraAceptar = idDeSolicitud(enviarSolicitud(otroCliente, idServicio));
    restringirCuenta(CORREO);
    assertThat(navegador.get(RUTA_SOLICITUDES + "/recibidas").statusCode())
        .isEqualTo(HttpStatus.OK.value());
    assertThat(codigoDeError(ofertar(navegador, paraAceptar, 0, "750.00")))
        .isEqualTo("CUENTA_RESTRINGIDA");
    assertThat(codigoDeError(rechazar(navegador, paraAceptar))).isEqualTo("CUENTA_RESTRINGIDA");
    assertThat(estadoActualEnBase(paraAceptar)).isEqualTo("PENDIENTE");
    assertThat(cambiosRegistrados(paraAceptar)).isEqualTo(1);

    jdbc.update("UPDATE usuario SET estado_cuenta = 'ACTIVA' WHERE correo_electronico = ?", CORREO);
    assertThat(contratar(navegador, otroCliente, paraAceptar).statusCode())
        .isEqualTo(HttpStatus.OK.value());
    restringirCuenta(CORREO);
    assertThat(codigoDeError(completar(navegador, paraAceptar))).isEqualTo("CUENTA_RESTRINGIDA");
  }

  @Test
  void unPrestadorRestringidoNoRechazaUnaPendiente() {
    long pendiente = idDeSolicitud(enviarSolicitud(cliente, idServicio));
    int historialInicial = cambiosRegistrados(pendiente);

    restringirCuenta(CORREO);
    HttpResponse<String> respuesta = rechazar(navegador, pendiente);

    assertThat(respuesta.statusCode()).isEqualTo(HttpStatus.FORBIDDEN.value());
    assertThat(codigoDeError(respuesta)).isEqualTo("CUENTA_RESTRINGIDA");
    assertThat(estadoActualEnBase(pendiente)).isEqualTo("PENDIENTE");
    assertThat(ultimoEstadoDelHistorial(pendiente)).isEqualTo("PENDIENTE");
    assertThat(cambiosRegistrados(pendiente)).isEqualTo(historialInicial);
  }

  @Test
  void unaCuentaSuspendidaNoEjecutaAccionesAutenticadasDeNegocio() {
    long id = idDeSolicitud(enviarSolicitud(cliente, idServicio));
    suspenderCuenta(CORREO_CLIENTE);

    HttpResponse<String> consulta = cliente.get(RUTA_SOLICITUDES + "/" + id);
    assertThat(consulta.statusCode()).isEqualTo(HttpStatus.FORBIDDEN.value());
    assertThat(codigoDeError(consulta)).isEqualTo("ACCESO_DENEGADO");
    assertThat(codigoDeError(cliente.post(RUTA_SOLICITUDES, pedidoDeSolicitud(idServicio))))
        .isEqualTo("ACCESO_DENEGADO");
  }

  @Test
  void elCuerpoNoFiltraCorreosContactosNiSecretos() {
    long id = idDeSolicitud(enviarSolicitud(cliente, idServicio));
    String detalle = cliente.get(RUTA_SOLICITUDES + "/" + id).body();
    String enviadas = cliente.get(RUTA_SOLICITUDES + "/enviadas").body();
    String recibidas = navegador.get(RUTA_SOLICITUDES + "/recibidas").body();

    for (String cuerpo : new String[] {detalle, enviadas, recibidas}) {
      assertThat(cuerpo).doesNotContain("correoElectronico");
      assertThat(cuerpo).doesNotContain("@moica.test");
      assertThat(cuerpo).doesNotContain("claveHash");
      assertThat(cuerpo).doesNotContain("secretoTotp");
      assertThat(cuerpo).doesNotContain("claveAlmacenamiento");
    }
  }

  @Test
  void sinSesionResponde401() {
    NavegadorDePrueba visitante = abrirNavegador();
    HttpResponse<String> respuesta =
        visitante.post(RUTA_SOLICITUDES, pedidoDeSolicitud(idServicio));
    assertThat(respuesta.statusCode()).isEqualTo(HttpStatus.UNAUTHORIZED.value());
    assertThat(codigoDeError(respuesta)).isEqualTo("NO_AUTENTICADO");
  }

  @Test
  void unaDescripcionVaciaSeRechazaEnLaFrontera() {
    Map<String, Object> pedido = new HashMap<>(pedidoDeSolicitud(idServicio));
    pedido.put("descripcionNecesidad", "   ");

    HttpResponse<String> respuesta = cliente.post(RUTA_SOLICITUDES, pedido);
    assertThat(respuesta.statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value());
    assertThat(codigoDeError(respuesta)).isEqualTo("VALIDACION");
  }

  private long insertarServicioActivoDe(String correo) {
    Long idServicioAjeno =
        jdbc.queryForObject(
            """
            INSERT INTO servicio_publicado
                (id_prestador, id_subcategoria_servicio, nombre, descripcion, estado)
            VALUES (?, ?, 'Otro servicio', 'Descripción', 'ACTIVO')
            RETURNING id_servicio_publicado
            """,
            Long.class,
            idDe(correo),
            idSubcategoria("Fontanería"));
    return Objects.requireNonNull(idServicioAjeno);
  }
}
