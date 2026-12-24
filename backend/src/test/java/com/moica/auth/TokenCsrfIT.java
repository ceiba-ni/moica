package com.moica.auth;

import static org.assertj.core.api.Assertions.assertThat;

import com.moica.NavegadorDePrueba;
import java.net.http.HttpResponse;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Executor;
import java.util.concurrent.Executors;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/**
 * El token CSRF es estable entre peticiones ordinarias y solo cambia cuando cambia la
 * autenticación.
 */
class TokenCsrfIT extends EscenarioDeSeguridad {

  private static final String COOKIE_CSRF = "XSRF-TOKEN";

  @Test
  void lasPeticionesOrdinariasNoCambianNiReemitenElToken() {
    iniciarSesion(navegador);
    String token = token();

    HttpResponse<String> lectura = navegador.get(RUTA_SESION);
    HttpResponse<String> mutacion = navegador.post(RUTA_SEGUNDO_FACTOR, Map.of());

    assertThat(lectura.statusCode()).isEqualTo(HttpStatus.OK.value());
    assertThat(mutacion.statusCode()).isEqualTo(HttpStatus.OK.value());
    // Ni siquiera la misma: una respuesta que llega tarde no puede pisar un token más nuevo.
    assertThat(cookiesCsrf(lectura)).isEmpty();
    assertThat(cookiesCsrf(mutacion)).isEmpty();
    assertThat(token()).isEqualTo(token);
  }

  @Test
  void unaMutacionConElTokenLeidoAntesDeOtraRespuestaSigueValiendo() {
    iniciarSesion(navegador);
    String leido = token();

    navegador.get(RUTA_SESION);

    assertThat(navegador.conCabeceraCsrf(leido).post(RUTA_SEGUNDO_FACTOR, Map.of()).statusCode())
        .isEqualTo(HttpStatus.OK.value());
  }

  @Test
  void lecturasYMutacionesSimultaneasNoSePisanElToken() {
    iniciarSesion(navegador);
    String token = token();

    try (var hilos = Executors.newFixedThreadPool(8)) {
      List<CompletableFuture<Integer>> estados =
          IntStream.range(0, 80)
              .mapToObj(
                  i ->
                      CompletableFuture.supplyAsync(
                          () ->
                              (i % 2 == 0
                                      ? navegador.get(RUTA_SESION)
                                      // Un código mal formado: llega al controlador (400) sin
                                      // cambiar nada; sin CSRF válido sería 403.
                                      : navegador.post(RUTA_VERIFICACION, Map.of("codigo", "x")))
                                  .statusCode(),
                          hilos))
              .toList();

      assertThat(estados.stream().map(CompletableFuture::join))
          .doesNotContain(HttpStatus.FORBIDDEN.value(), HttpStatus.UNAUTHORIZED.value());
    }
    assertThat(token()).isEqualTo(token);
  }

  @Test
  void lasRespuestasEnVueloNoPisanElTokenNuevoDelCierreDeSesion() {
    iniciarSesion(navegador);

    try (var hilos = Executors.newFixedThreadPool(8)) {
      List<CompletableFuture<HttpResponse<String>>> lecturas = lecturasEnParalelo(hilos);
      HttpResponse<String> cierre = navegador.delete(RUTA_SESION);
      lecturas.addAll(lecturasEnParalelo(hilos));

      assertThat(cierre.statusCode()).isEqualTo(HttpStatus.NO_CONTENT.value());
      // Unas llegan antes del cierre (200) y otras después (401); ninguna escribe el token.
      assertThat(lecturas.stream().map(CompletableFuture::join))
          .allSatisfy(lectura -> assertThat(cookiesCsrf(lectura)).isEmpty());
      assertThat(cookiesCsrf(cierre))
          .singleElement()
          .satisfies(c -> assertThat(c).startsWith(COOKIE_CSRF + "=" + token() + ";"));
    }
    assertThat(iniciarSesion(navegador, CORREO, CLAVE).statusCode())
        .isEqualTo(HttpStatus.CREATED.value());
  }

  private List<CompletableFuture<HttpResponse<String>>> lecturasEnParalelo(Executor hilos) {
    return new ArrayList<>(
        IntStream.range(0, 20)
            .mapToObj(i -> CompletableFuture.supplyAsync(() -> navegador.get(RUTA_SESION), hilos))
            .toList());
  }

  @Test
  void conSesionUnTokenAusenteOIncorrectoSigueProhibido() {
    iniciarSesion(navegador);

    HttpResponse<String> incorrecto =
        navegador.conCabeceraCsrf("no-es-el-token").post(RUTA_SEGUNDO_FACTOR, Map.of());
    HttpResponse<String> ausente = navegador.postSinTokenCsrf(RUTA_SEGUNDO_FACTOR, Map.of());

    assertThat(incorrecto.statusCode()).isEqualTo(HttpStatus.FORBIDDEN.value());
    assertThat(ausente.statusCode()).isEqualTo(HttpStatus.FORBIDDEN.value());
    assertThat(codigoDeError(incorrecto)).isEqualTo("ACCESO_DENEGADO");
  }

  @Test
  void iniciarSesionRotaElTokenTambienAlCambiarDeCuenta() {
    String anonimo = token();
    HttpResponse<String> entrada = iniciarSesion(navegador);
    exigirRotacion(entrada, anonimo);

    String deLaPrimera = token();
    registrar(navegador, "otra@moica.test", CLAVE);
    HttpResponse<String> cambio = iniciarSesion(navegador, "otra@moica.test", CLAVE);

    assertThat(cambio.statusCode()).isEqualTo(HttpStatus.CREATED.value());
    exigirRotacion(cambio, deLaPrimera);
  }

  @Test
  void cerrarSesionRotaElToken() {
    iniciarSesion(navegador);
    String anterior = token();

    exigirRotacion(navegador.delete(RUTA_SESION), anterior);

    assertThat(iniciarSesion(navegador, CORREO, CLAVE).statusCode())
        .isEqualTo(HttpStatus.CREATED.value());
  }

  @Test
  void cambiarLaClaveRotaElTokenYUnIntentoFallidoNo() {
    iniciarSesion(navegador);
    String anterior = token();

    assertThat(cambiarClave("Otra2026$equivocada").statusCode())
        .isNotEqualTo(HttpStatus.NO_CONTENT.value());
    assertThat(token()).isEqualTo(anterior);
    assertThat(navegador.get(RUTA_SESION).statusCode()).isEqualTo(HttpStatus.OK.value());

    exigirRotacion(cambiarClave(CLAVE), anterior);
  }

  @Test
  void unInicioDeSesionFallidoNoTocaElTokenNiLaSesionAbierta() {
    iniciarSesion(navegador);
    String anterior = token();

    HttpResponse<String> fallido = iniciarSesion(navegador, CORREO, "Otra2026$equivocada");

    assertThat(fallido.statusCode()).isEqualTo(HttpStatus.UNAUTHORIZED.value());
    assertThat(token()).isEqualTo(anterior);
    assertThat(navegador.get(RUTA_SESION).statusCode()).isEqualTo(HttpStatus.OK.value());
  }

  @Test
  void activarCompletarYDesactivarElSegundoFactorRotanElToken() {
    iniciarSesion(navegador);
    String secreto =
        json(navegador.post(RUTA_SEGUNDO_FACTOR, Map.of())).get("claveManual").asString();
    String antesDeActivar = token();

    exigirRotacion(
        navegador.post(
            RUTA_SEGUNDO_FACTOR + "/activacion", Map.of("codigo", codigoValido(secreto))),
        antesDeActivar);

    NavegadorDePrueba provisional = abrirNavegador();
    String antesDeEntrar = provisional.cookie(COOKIE_CSRF).orElseThrow();
    iniciarSesion(provisional);
    String parcial = provisional.cookie(COOKIE_CSRF).orElseThrow();
    assertThat(parcial).isNotEqualTo(antesDeEntrar);

    HttpResponse<String> fallido =
        provisional.post(RUTA_VERIFICACION, Map.of("codigo", codigoDeOtroMomento(secreto)));
    assertThat(fallido.statusCode()).isEqualTo(HttpStatus.FORBIDDEN.value());
    assertThat(cookiesCsrf(fallido)).isEmpty();

    HttpResponse<String> completa =
        provisional.post(RUTA_VERIFICACION, Map.of("codigo", codigoValido(secreto)));
    exigirRotacion(provisional, completa, parcial);

    String antesDeDesactivar = token();
    HttpResponse<String> rechazada =
        navegador.post(
            RUTA_SEGUNDO_FACTOR + "/desactivacion",
            Map.of("claveActual", CLAVE, "codigo", codigoDeOtroMomento(secreto)));
    assertThat(rechazada.statusCode()).isEqualTo(HttpStatus.FORBIDDEN.value());
    assertThat(cookiesCsrf(rechazada)).isEmpty();
    exigirRotacion(
        navegador.post(
            RUTA_SEGUNDO_FACTOR + "/desactivacion",
            Map.of("claveActual", CLAVE, "codigo", codigoValido(secreto))),
        antesDeDesactivar);
  }

  @Test
  void unaSesionRevocadaResponde401SinCambiarElToken() {
    iniciarSesion(navegador);
    String anterior = token();
    jdbc.update("UPDATE sesion SET fecha_expiracion = fecha_inicio + interval '1 millisecond'");

    HttpResponse<String> lectura = navegador.get(RUTA_SESION);
    HttpResponse<String> mutacion = navegador.post(RUTA_SEGUNDO_FACTOR, Map.of());

    assertThat(lectura.statusCode()).isEqualTo(HttpStatus.UNAUTHORIZED.value());
    assertThat(mutacion.statusCode()).isEqualTo(HttpStatus.UNAUTHORIZED.value());
    assertThat(cookiesCsrf(lectura)).isEmpty();
    assertThat(cookiesCsrf(mutacion)).isEmpty();
    assertThat(token()).isEqualTo(anterior);
  }

  private HttpResponse<String> cambiarClave(String actual) {
    return navegador.put(
        RUTA_CLAVE, Map.of("claveActual", actual, "claveNueva", "Nueva2026$segura"));
  }

  private String token() {
    return navegador.cookie(COOKIE_CSRF).orElseThrow();
  }

  private void exigirRotacion(HttpResponse<String> transicion, String anterior) {
    exigirRotacion(navegador, transicion, anterior);
  }

  /**
   * La transición entrega un token nuevo en una sola cookie, el anterior deja de servir con ella y
   * el nuevo sirve a la primera.
   */
  private void exigirRotacion(
      NavegadorDePrueba desde, HttpResponse<String> transicion, String anterior) {
    assertThat(transicion.statusCode()).isBetween(200, 204);
    String nuevo = desde.cookie(COOKIE_CSRF).orElseThrow();
    assertThat(nuevo).isNotEqualTo(anterior);
    assertThat(cookiesCsrf(transicion))
        .singleElement()
        .satisfies(
            cookie ->
                assertThat(cookie)
                    .startsWith(COOKIE_CSRF + "=" + nuevo + ";")
                    .contains("Path=/", "SameSite=Lax")
                    .doesNotContain("HttpOnly", "Max-Age"));

    // Un registro vacío no cambia nada: con token válido responde 400 y no 403.
    assertThat(desde.conCabeceraCsrf(anterior).post(RUTA_USUARIOS, Map.of()).statusCode())
        .isEqualTo(HttpStatus.FORBIDDEN.value());
    assertThat(desde.post(RUTA_USUARIOS, Map.of()).statusCode())
        .isEqualTo(HttpStatus.BAD_REQUEST.value());
  }

  private static List<String> cookiesCsrf(HttpResponse<String> respuesta) {
    return respuesta.headers().allValues("set-cookie").stream()
        .filter(cookie -> cookie.startsWith(COOKIE_CSRF + "="))
        .toList();
  }
}
