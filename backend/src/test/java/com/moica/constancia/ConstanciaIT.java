package com.moica.constancia;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moica.NavegadorDePrueba;
import java.net.http.HttpResponse;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Quién puede descargar la constancia, cuándo existe y qué deja salir de Moica. */
class ConstanciaIT extends EscenarioDeConstancia {

  @Test
  void lasDosPartesDescarganLaConstanciaYCadaUnaLlevaSuPropioCodigo() {
    long id = solicitudAceptada();
    Set<String> codigos = new HashSet<>();

    for (NavegadorDePrueba parte : List.of(cliente, navegador, cliente)) {
      HttpResponse<byte[]> descarga = parte.postYDescargar(rutaDeConstancias(id));

      assertThat(descarga.statusCode()).isEqualTo(201);
      assertThat(descarga.headers().firstValue("Content-Type")).hasValue("application/pdf");
      assertThat(descarga.headers().firstValue("Content-Disposition"))
          .hasValue("attachment; filename=\"constancia-moica-solicitud-" + id + "-acuerdo-1.pdf\"");
      assertThat(descarga.headers().firstValue("Cache-Control").orElse("")).contains("no-store");
      String texto = LectorDePdf.texto(descarga.body());
      assertThat(texto)
          .contains("Total vigente C$750 por trabajo")
          .contains("Referencia Solicitud " + id + ", acuerdo 1")
          .contains("moica.example/verificar");
      codigos.add(codigoImpreso(texto));
    }

    assertThat(codigos).as("la tercera repite la primera descarga").hasSize(3);
    assertThat(registradas()).containsExactlyInAnyOrderElementsOf(codigos);
  }

  @Test
  void soloSeRegistraLaQueSeEntrego() {
    long id = solicitudAceptada();
    assertThat(registradas()).as("contratar no emite nada").isEmpty();

    cliente.get(rutaDeConstancias(id));
    assertThat(cliente.postSinTokenCsrf(rutaDeConstancias(id), Map.of()).statusCode())
        .isEqualTo(403);
    cuentaAutenticada(CORREO_TERCERO).postYDescargar(rutaDeConstancias(id));
    abrirNavegador().postYDescargar(rutaDeConstancias(id));

    assertThat(registradas()).isEmpty();
  }

  @Test
  void loEmitidoNoSeCorrigeNiSeBorra() {
    emitir(cliente, solicitudAceptada());

    for (String intento :
        List.of(
            "UPDATE constancia_emitida SET estado_al_emitir = 'COMPLETADA'",
            "DELETE FROM constancia_emitida")) {
      assertThatThrownBy(() -> jdbc.update(intento))
          .hasMessageContaining("Una constancia emitida no se modifica ni se borra");
    }
  }

  @Test
  void trasUnAjusteLaConstanciaLlevaTodoElRecorrido() {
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

    assertThat(sinLoDeEstaEmision(texto(cliente, id))).isEqualTo(sinLoDeEstaEmision(antes));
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
    jdbc.execute("TRUNCATE constancia_emitida, ajuste_acuerdo, acuerdo_servicio");

    for (long id : List.of(pendiente, antigua)) {
      HttpResponse<String> respuesta = cliente.post(rutaDeConstancias(id), Map.of());
      assertThat(respuesta.statusCode()).isEqualTo(409);
      assertThat(codigoDeError(respuesta)).isEqualTo("SIN_ACUERDO_REGISTRADO");
    }
  }

  @ParameterizedTest
  @ValueSource(booleans = {true, false})
  void quienNoParticipaNoSabeNiQueExiste(boolean conSesion) {
    long id = solicitudAceptada();
    NavegadorDePrueba ajeno = conSesion ? cuentaAutenticada(CORREO_TERCERO) : abrirNavegador();

    HttpResponse<String> respuesta = ajeno.post(rutaDeConstancias(id), Map.of());
    HttpResponse<String> inexistente = ajeno.post(rutaDeConstancias(id + 1_000), Map.of());

    assertThat(respuesta.statusCode()).isEqualTo(conSesion ? 404 : 401);
    assertThat(inexistente.statusCode()).isEqualTo(respuesta.statusCode());
    assertThat(codigoDeError(respuesta)).isEqualTo(codigoDeError(inexistente));
    assertThat(respuesta.body()).doesNotContain("MOI-").doesNotContain("acuerdo");
  }

  private String texto(NavegadorDePrueba desde, long idSolicitud) {
    return LectorDePdf.texto(emitir(desde, idSolicitud));
  }

  private List<String> registradas() {
    return jdbc.queryForList("SELECT codigo FROM constancia_emitida", String.class);
  }

  private static String sinLoDeEstaEmision(String texto) {
    return texto.replaceAll("Emitida el [^(]+", "").replace(codigoImpreso(texto), "");
  }
}
