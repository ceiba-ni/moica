package com.moica.calificacion;

import static org.assertj.core.api.Assertions.assertThat;

import com.moica.NavegadorDePrueba;
import java.net.http.HttpResponse;
import java.sql.Connection;
import java.util.List;
import java.util.Objects;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;
import org.springframework.http.HttpStatus;

/**
 * Operaciones que se cruzan sobre el mismo comentario.
 *
 * <p>Una transacción externa retiene la fila mientras la petición ya entró, y al soltarla la
 * petición tiene que decidir con lo que quedó y no con lo que había leído.
 */
@Timeout(120)
class ConcurrenciaDeComentariosIT extends EscenarioDeComentarios {

  private ExecutorService hilos;
  private long idSolicitud;
  private String referencia;
  private NavegadorDePrueba tercero;

  @BeforeEach
  void prepararConcurrencia() {
    idSolicitud = solicitudComentada(cliente, "Muy puntual.", CON_NOMBRE);
    referencia = referenciaDe(idSolicitud);
    tercero = cuentaAutenticada(CORREO_TERCERO);
    hilos = Executors.newCachedThreadPool();
  }

  @AfterEach
  void cerrarHilos() {
    hilos.shutdownNow();
  }

  @Test
  void noSeAbreUnCasoSobreLoQueSuAutorHacePrivadoALaVez() throws Exception {
    HttpResponse<String> reporte =
        mientrasOtraTransaccion(
            "UPDATE calificacion_usuario SET visibilidad = 'PRIVADO',"
                + " revision_visibilidad = revision_visibilidad + 1",
            () -> reportarComentario(tercero, referencia));

    assertThat(reporte.statusCode()).isEqualTo(HttpStatus.NOT_FOUND.value());
    assertThat(casosEnBase(idSolicitud)).isZero();
  }

  @Test
  void publicarALaVezQueOtraPantallaLoHacePrivadoNoLoVuelveAPublicar() throws Exception {
    HttpResponse<String> cambio =
        mientrasOtraTransaccion(
            "UPDATE calificacion_usuario SET visibilidad = 'PRIVADO',"
                + " revision_visibilidad = revision_visibilidad + 1",
            () -> elegir(cliente, idSolicitud, ANONIMO, 1));

    assertThat(cambio.statusCode()).isEqualTo(HttpStatus.CONFLICT.value());
    assertThat(cuantosSePublican()).isZero();
  }

  @Test
  void dosReportesSimultaneosDeLaMismaCuentaDejanUnSoloCaso() throws Exception {
    Callable<HttpResponse<String>> reportar = () -> reportarComentario(tercero, referencia);

    List<Integer> estados =
        hilos.invokeAll(List.of(reportar, reportar, reportar)).stream()
            .map(ConcurrenciaDeComentariosIT::estadoDe)
            .toList();

    assertThat(estados).containsExactlyInAnyOrder(201, 409, 409);
    assertThat(casosEnBase(idSolicitud)).isEqualTo(1);
    assertThat(jdbc.queryForObject("SELECT count(*) FROM historial_caso", Integer.class))
        .isEqualTo(1);
  }

  /** Dos casos distintos sobre el mismo comentario: uno lo retira y el otro se entera. */
  @Test
  void dosCasosNoRetiranElMismoComentarioALaVez() throws Exception {
    NavegadorDePrueba admin = administradora(CORREO_ADMIN);
    long uno = casoCerrado(admin, tercero, idSolicitud, "PROCEDENTE");
    long dos = casoCerrado(admin, navegador, idSolicitud, "PROCEDENTE");

    List<Integer> estados =
        hilos
            .invokeAll(
                List.<Callable<HttpResponse<String>>>of(
                    () -> decidir(admin, uno, "retiro"), () -> decidir(admin, dos, "retiro")))
            .stream()
            .map(ConcurrenciaDeComentariosIT::estadoDe)
            .toList();

    assertThat(estados).containsExactlyInAnyOrder(200, 409);
    assertThat(
            jdbc.queryForObject(
                "SELECT count(*) FROM historial_caso WHERE tipo_evento = 'COMENTARIO_RETIRADO'",
                Integer.class))
        .isEqualTo(1);
  }

  private HttpResponse<String> mientrasOtraTransaccion(
      String cambio, Callable<HttpResponse<String>> peticion) throws Exception {
    try (Connection otra = Objects.requireNonNull(jdbc.getDataSource()).getConnection()) {
      otra.setAutoCommit(false);
      try (var sentencia = otra.createStatement()) {
        sentencia.executeUpdate(cambio);
      }
      Future<HttpResponse<String>> respuesta = hilos.submit(peticion);
      esperarAQueAlguienEspereUnBloqueo(jdbc);
      otra.commit();
      otra.setAutoCommit(true);
      return respuesta.get();
    }
  }

  private static int estadoDe(Future<HttpResponse<String>> respuesta) {
    try {
      return respuesta.get().statusCode();
    } catch (Exception fallo) {
      throw new AssertionError(fallo);
    }
  }
}
