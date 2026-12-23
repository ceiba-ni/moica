package com.moica.guardado;

import static org.assertj.core.api.Assertions.assertThat;

import com.moica.NavegadorDePrueba;
import com.moica.servicio.EscenarioDeServicio;
import java.net.http.HttpResponse;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** Guardados privados por cuenta (#119): aislamiento, independencia, repetición y visibilidad. */
class GuardadoIT extends EscenarioDeServicio {

  private static final String RUTA = "/api/guardados";

  private long idServicio;
  private long idPrestador;
  private String servicio;
  private String prestador;

  @BeforeEach
  void publicar() {
    aprobarBasica(administradora(CORREO_ADMIN));
    idServicio = idDe(crearServicio("Destape urgente"));
    assertThat(activar(idServicio).statusCode()).isEqualTo(HttpStatus.OK.value());
    idPrestador = idDe(CORREO);
    servicio = RUTA + "/servicios/" + idServicio;
    prestador = RUTA + "/prestadores/" + idPrestador;
  }

  @Test
  void cadaCuentaVeYCambiaSoloSuListaTambienDesdeOtraSesion() {
    NavegadorDePrueba ana = cuenta("ana@moica.test");
    guardar(ana, servicio);
    guardar(ana, prestador);

    JsonNode otraSesion = lista(entrar("ana@moica.test"));
    assertThat(otraSesion.get("servicios").get(0).get("servicio").get("nombre").asString())
        .isEqualTo("Destape urgente");
    assertThat(
            otraSesion.get("prestadores").get(0).get("prestador").get("nombrePublico").asString())
        .isEqualTo("Taller La Esperanza");

    NavegadorDePrueba bruno = cuenta("bruno@moica.test");
    assertVacia(bruno);
    quitar(bruno, servicio);
    quitar(bruno, prestador);
    assertCantidades(ana, 1, 1);
  }

  @Test
  void unaPestanaConLaCuentaAnteriorNoLeeNiCambiaLaQueEntroDespues() {
    NavegadorDePrueba ana = cuenta("ana@moica.test");
    NavegadorDePrueba bruno = cuenta("bruno@moica.test");
    guardar(bruno, servicio);
    guardar(bruno, prestador);

    // La cookie ya es de Bruno, pero la pestaña todavía declara a Ana.
    NavegadorDePrueba pestanaAtrasada = bruno.declarandoCuenta(idDe("ana@moica.test"));
    for (HttpResponse<String> respuesta :
        List.of(
            pestanaAtrasada.get(RUTA),
            pestanaAtrasada.put(servicio, Map.of()),
            pestanaAtrasada.put(prestador, Map.of()),
            pestanaAtrasada.delete(servicio),
            pestanaAtrasada.delete(prestador))) {
      assertThat(respuesta.statusCode()).isEqualTo(HttpStatus.CONFLICT.value());
      assertThat(json(respuesta).get("codigo").asString()).isEqualTo("CUENTA_CAMBIADA");
      assertThat(respuesta.body()).doesNotContain("Destape urgente", "Taller La Esperanza");
    }

    assertCantidades(bruno.declarandoCuenta(idDe("bruno@moica.test")), 1, 1);
    assertVacia(ana);
  }

  @Test
  void sinDeclararLaCuentaNoSeAtiende() {
    registrar(abrirNavegador(), "ana@moica.test", CLAVE);
    NavegadorDePrueba ana = abrirNavegador();
    iniciarSesion(ana, "ana@moica.test", CLAVE);

    assertThat(ana.get(RUTA).statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value());
    assertThat(ana.put(servicio, Map.of()).statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value());
  }

  @Test
  void quitarUnTipoConservaElOtroEnLosDosSentidos() {
    NavegadorDePrueba ana = cuenta("ana@moica.test");

    guardar(ana, servicio);
    assertCantidades(ana, 1, 0);
    guardar(ana, prestador);

    quitar(ana, servicio);
    assertCantidades(ana, 0, 1);

    guardar(ana, servicio);
    quitar(ana, prestador);
    assertCantidades(ana, 1, 0);
  }

  @Test
  void repetirUnaAccionAunqueSeaALaVezNoDuplicaNiFalla() {
    NavegadorDePrueba ana = cuenta("ana@moica.test");

    List<CompletableFuture<Integer>> intentos =
        IntStream.range(0, 8)
            .mapToObj(
                i -> CompletableFuture.supplyAsync(() -> ana.put(servicio, Map.of()).statusCode()))
            .toList();
    assertThat(intentos.stream().map(CompletableFuture::join))
        .containsOnly(HttpStatus.NO_CONTENT.value());
    guardar(ana, prestador);
    guardar(ana, prestador);
    assertCantidades(ana, 1, 1);

    quitar(ana, servicio);
    quitar(ana, servicio);
    assertCantidades(ana, 0, 1);
  }

  @Test
  void sinSesionOSinTokenCsrfNoSeLeeNiSeGuardaNada() {
    NavegadorDePrueba visitante = abrirNavegador();
    assertThat(visitante.get(RUTA).statusCode()).isEqualTo(HttpStatus.UNAUTHORIZED.value());
    assertThat(visitante.put(servicio, Map.of()).statusCode())
        .isEqualTo(HttpStatus.UNAUTHORIZED.value());
    assertThat(visitante.delete(prestador).statusCode()).isEqualTo(HttpStatus.UNAUTHORIZED.value());

    NavegadorDePrueba ana = cuenta("ana@moica.test");
    assertThat(ana.putSinTokenCsrf(servicio, Map.of()).statusCode())
        .isEqualTo(HttpStatus.FORBIDDEN.value());
    assertVacia(ana);
  }

  @Test
  void laListaPrivadaNoSePuedeCachear() {
    HttpResponse<String> respuesta = cuenta("ana@moica.test").get(RUTA);

    assertThat(respuesta.headers().firstValue("Cache-Control").orElse("")).contains("no-store");
  }

  @Test
  void loQueDejaDeVerseNoEntregaDatosYSeSiguePudiendoQuitar() {
    NavegadorDePrueba ana = cuenta("ana@moica.test");
    guardar(ana, servicio);
    guardar(ana, prestador);

    // No disponible: el perfil público sigue visible; el servicio, no.
    dejarDisponible("NO_DISPONIBLE");
    JsonNode noDisponible = lista(ana);
    assertThat(noDisponible.get("servicios").get(0).get("servicio").isNull()).isTrue();
    assertThat(
            noDisponible
                .get("prestadores")
                .get(0)
                .get("prestador")
                .get("disponibilidad")
                .asString())
        .isEqualTo("NO_DISPONIBLE");

    restringirCuenta(CORREO);
    HttpResponse<String> retirado = ana.get(RUTA);
    assertThat(retirado.body()).doesNotContain("Destape urgente", "Taller La Esperanza");
    assertThat(json(retirado).get("prestadores").get(0).get("prestador").isNull()).isTrue();

    // Guardar de nuevo algo oculto responde como si no existiera.
    NavegadorDePrueba bruno = cuenta("bruno@moica.test");
    assertThat(bruno.put(servicio, Map.of()).statusCode()).isEqualTo(HttpStatus.NOT_FOUND.value());
    assertThat(bruno.put(prestador, Map.of()).statusCode()).isEqualTo(HttpStatus.NOT_FOUND.value());
    assertVacia(bruno);

    quitar(ana, servicio);
    quitar(ana, prestador);
    assertVacia(ana);
  }

  /** La lista privada entrega el precio completo, no solo el importe, y sigue sus cambios. */
  @Test
  void elServicioGuardadoLlevaSuPrecioCompletoEnCadaModalidad() {
    NavegadorDePrueba ana = cuenta("ana@moica.test");
    guardar(ana, servicio);
    comprobarPrecioGuardado(ana, "null", "A_CONVENIR", "null", "null", "true");

    ponerPrecio("499.99, 'FIJO', 'TRABAJO', NULL, FALSE");
    comprobarPrecioGuardado(ana, "499.99", "FIJO", "TRABAJO", "null", "false");
    ponerPrecio("450, 'DESDE', 'HORA', NULL, TRUE");
    comprobarPrecioGuardado(ana, "450.0", "DESDE", "HORA", "null", "true");
    ponerPrecio("900, 'FIJO', 'OTRA', 'persona', FALSE");
    comprobarPrecioGuardado(ana, "900.0", "FIJO", "OTRA", "persona", "false");
    ponerPrecio("500, NULL, NULL, NULL, NULL");
    comprobarPrecioGuardado(ana, "500.0", "REFERENCIA", "null", "null", "null");

    quitar(ana, servicio);
    assertVacia(ana);
    guardar(ana, servicio);
    comprobarPrecioGuardado(ana, "500.0", "REFERENCIA", "null", "null", "null");
  }

  private void ponerPrecio(String valores) {
    jdbc.execute(
        "UPDATE servicio_publicado SET (precio_referencia, modalidad_precio, unidad_precio,"
            + " unidad_personalizada, precio_negociable) = ("
            + valores
            + ") WHERE id_servicio_publicado = "
            + idServicio);
  }

  private void comprobarPrecioGuardado(
      NavegadorDePrueba persona,
      String importe,
      String modalidad,
      String unidad,
      String personalizada,
      String negociable) {
    JsonNode guardado = lista(persona).get("servicios").get(0).get("servicio");
    assertThat(
            Stream.of(
                    "precioReferencia",
                    "moneda",
                    "modalidadPrecio",
                    "unidadPrecio",
                    "unidadPersonalizada",
                    "precioNegociable")
                .map(
                    campo ->
                        guardado.get(campo).isNull() ? "null" : guardado.get(campo).asString()))
        .containsExactly(importe, "NIO", modalidad, unidad, personalizada, negociable);
  }

  @Test
  void unaCuentaRestringidaConservaSusGuardadosYPuedeCambiarlos() {
    NavegadorDePrueba ana = cuenta("ana@moica.test");
    guardar(ana, servicio);
    restringirCuenta("ana@moica.test");

    guardar(ana, prestador);
    quitar(ana, servicio);
    assertCantidades(ana, 0, 1);
  }

  private NavegadorDePrueba cuenta(String correo) {
    registrar(abrirNavegador(), correo, CLAVE);
    return entrar(correo);
  }

  private NavegadorDePrueba entrar(String correo) {
    NavegadorDePrueba persona = abrirNavegador();
    iniciarSesion(persona, correo, CLAVE);
    return persona.declarandoCuenta(idDe(correo));
  }

  private void guardar(NavegadorDePrueba persona, String ruta) {
    assertThat(persona.put(ruta, Map.of()).statusCode()).isEqualTo(HttpStatus.NO_CONTENT.value());
  }

  private void quitar(NavegadorDePrueba persona, String ruta) {
    assertThat(persona.delete(ruta).statusCode()).isEqualTo(HttpStatus.NO_CONTENT.value());
  }

  private JsonNode lista(NavegadorDePrueba persona) {
    HttpResponse<String> respuesta = persona.get(RUTA);
    assertThat(respuesta.statusCode()).isEqualTo(HttpStatus.OK.value());
    return json(respuesta);
  }

  private void assertCantidades(NavegadorDePrueba persona, int servicios, int prestadores) {
    JsonNode lista = lista(persona);
    assertThat(lista.get("servicios")).hasSize(servicios);
    assertThat(lista.get("prestadores")).hasSize(prestadores);
  }

  private void assertVacia(NavegadorDePrueba persona) {
    assertCantidades(persona, 0, 0);
  }
}
