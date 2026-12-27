package com.moica.constancia;

import static org.assertj.core.api.Assertions.assertThat;

import com.moica.NavegadorDePrueba;
import com.moica.chat.EscenarioDeChat;
import java.net.http.HttpResponse;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Quién puede descargar la constancia, cuándo existe y qué deja salir de Moica. */
class ConstanciaIT extends EscenarioDeChat {

  @Test
  void lasDosPartesDescarganLaMismaConstanciaConElCodigoDeSuAcuerdo() {
    long id = solicitudAceptada();

    for (NavegadorDePrueba parte : List.of(cliente, navegador)) {
      HttpResponse<byte[]> descarga = parte.descargar(ruta(id));

      assertThat(descarga.statusCode()).isEqualTo(200);
      assertThat(descarga.headers().firstValue("Content-Type")).hasValue("application/pdf");
      assertThat(descarga.headers().firstValue("Content-Disposition"))
          .hasValue("attachment; filename=\"constancia-moica-solicitud-" + id + "-acuerdo-1.pdf\"");
      assertThat(descarga.headers().firstValue("Cache-Control").orElse("")).contains("no-store");
      assertThat(LectorDePdf.texto(descarga.body()))
          .contains("Total vigente C$750 por trabajo")
          .contains("Referencia Solicitud " + id + ", acuerdo 1")
          .contains(codigo(id, 1))
          .contains("moica.example/verificar");
    }
  }

  @Test
  void trasUnAjusteLaConstanciaLlevaOtroCodigoYTodoElRecorrido() {
    long id = solicitudAceptada();
    proponerAjuste(navegador, id, ajuste(1, 0, "950.00"));
    String conElCambioPendiente = texto(cliente, id);
    proponerAjuste(cliente, id, ajuste(1, 1, "900.00"));
    responderAjuste(navegador, id, "aceptacion", 2);

    String despues = texto(cliente, id);

    // Lo que nadie aceptó no se imprime, ni pendiente ni reemplazado.
    assertThat(conElCambioPendiente).contains("C$750").doesNotContain("C$950");
    assertThat(despues)
        .contains("Total vigente C$900")
        .contains("Acuerdo 1: con este se contrató por C$750")
        .contains("Acuerdo 2: ajuste de +C$150, total C$900")
        .contains("Motivo El cable está quemado y hay que cambiarlo.")
        .contains(codigo(id, 2))
        .doesNotContain(codigo(id, 1))
        .doesNotContain("C$950");
  }

  @Test
  void noDejaSalirLaDireccionLosContactosNiElMotivoDeLaCancelacion() {
    agregarContacto("WhatsApp 8888-1234");
    long id = solicitudAceptada();
    enviarMensaje(cliente, id, "El portón queda sin llave.");
    cancelarConMotivo(cliente, id, "Me separé y me mudo.");

    String texto = texto(navegador, id);

    assertThat(texto).contains("Cancelada La canceló el cliente");
    assertThat(texto)
        .doesNotContain("UCA")
        .doesNotContain("8888")
        .doesNotContain("portón")
        .doesNotContain("Me separé")
        .doesNotContain("@");
  }

  @Test
  void conservaLosNombresDeCuandoSeAcordo() {
    long id = solicitudAceptada();
    String antes = texto(cliente, id);
    jdbc.update("UPDATE usuario SET nombre_completo = 'Nombre nuevo'");
    jdbc.update("UPDATE perfil_prestador SET nombre_publico = 'Taller nuevo'");
    jdbc.update("UPDATE servicio_publicado SET nombre = 'Anuncio nuevo'");

    assertThat(sinFecha(texto(cliente, id))).isEqualTo(sinFecha(antes));
  }

  @Test
  void cerradaOConLaCuentaRestringidaSeSigueDescargando() {
    long completada = solicitudAceptada();
    completar(navegador, completada);
    long cancelada = solicitudAceptada();
    cancelarConMotivo(navegador, cancelada, "Imprevisto");
    restringirCuenta(CORREO_CLIENTE);

    assertThat(texto(cliente, completada)).contains("Completada El prestador marcó el servicio");
    assertThat(texto(cliente, cancelada)).contains("Cancelada La canceló el prestador");
  }

  @Test
  void sinAcuerdoRegistradoNoHayConstancia() {
    long pendiente = solicitudPendiente();
    long antigua = solicitudAceptada();
    jdbc.execute("TRUNCATE ajuste_acuerdo, acuerdo_servicio");

    for (long id : List.of(pendiente, antigua)) {
      HttpResponse<String> respuesta = cliente.get(ruta(id));
      assertThat(respuesta.statusCode()).isEqualTo(409);
      assertThat(codigoDeError(respuesta)).isEqualTo("SIN_ACUERDO_REGISTRADO");
    }
  }

  @ParameterizedTest
  @ValueSource(booleans = {true, false})
  void quienNoParticipaNoSabeNiQueExiste(boolean conSesion) {
    long id = solicitudAceptada();
    NavegadorDePrueba ajeno = conSesion ? cuentaAutenticada(CORREO_TERCERO) : abrirNavegador();

    HttpResponse<String> respuesta = ajeno.get(ruta(id));
    HttpResponse<String> inexistente = ajeno.get(ruta(id + 1_000));

    assertThat(respuesta.statusCode()).isEqualTo(conSesion ? 404 : 401);
    assertThat(inexistente.statusCode()).isEqualTo(respuesta.statusCode());
    assertThat(codigoDeError(respuesta)).isEqualTo(codigoDeError(inexistente));
    assertThat(respuesta.body()).doesNotContain("MOI-").doesNotContain("acuerdo");
  }

  private String texto(NavegadorDePrueba desde, long idSolicitud) {
    HttpResponse<byte[]> descarga = desde.descargar(ruta(idSolicitud));
    assertThat(descarga.statusCode()).isEqualTo(200);
    return LectorDePdf.texto(descarga.body());
  }

  private String codigo(long idSolicitud, int numero) {
    return jdbc.queryForObject(
        "SELECT codigo FROM acuerdo_servicio WHERE id_solicitud_servicio = ? AND numero = ?",
        String.class,
        idSolicitud,
        numero);
  }

  private static String sinFecha(String texto) {
    return texto.replaceAll("Emitida el [^(]+", "");
  }

  private static String ruta(long idSolicitud) {
    return RUTA_SOLICITUDES + "/" + idSolicitud + "/constancia";
  }
}
