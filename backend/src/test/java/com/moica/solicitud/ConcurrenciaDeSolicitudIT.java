package com.moica.solicitud;

import static org.assertj.core.api.Assertions.assertThat;

import com.moica.NavegadorDePrueba;
import java.math.BigDecimal;
import java.net.http.HttpResponse;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.SQLException;
import java.util.List;
import java.util.Objects;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import javax.sql.DataSource;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.HttpStatus;

/**
 * Qué pasa cuando dos acciones tocan la misma solicitud a la vez.
 *
 * <p>Sin bloquear la fila, aceptar y cancelar podrían leer el mismo {@code PENDIENTE} y dejar dos
 * transiciones incompatibles. Aquí el orden lo fija la prueba reteniendo la solicitud con {@code
 * FOR UPDATE} y soltándola cuando ambas peticiones ya esperan.
 */
class ConcurrenciaDeSolicitudIT extends EscenarioDeSolicitud {

  private static final long ESPERA_MAXIMA_MS = 30_000;

  private NavegadorDePrueba cliente;
  private ExecutorService hilos;
  private long idSolicitud;
  private long idServicio;

  @BeforeEach
  void prepararConcurrencia() {
    idServicio = publicarServicioActivo();
    cliente = clienteAutenticado();
    idSolicitud = idDeSolicitud(enviarSolicitud(cliente, idServicio));
    assertThat(ofertar(navegador, idSolicitud, 0, "750.00").statusCode())
        .isEqualTo(HttpStatus.OK.value());
    hilos = Executors.newCachedThreadPool();
  }

  @AfterEach
  void cerrarHilos() {
    hilos.shutdownNow();
  }

  @Test
  @Timeout(180)
  void aceptarYCancelarNoDejanEstadoEHistorialDivergentes() throws Exception {
    Future<HttpResponse<String>> aceptacion;
    Future<HttpResponse<String>> cancelacion;

    Connection retencion = retenerLaSolicitud();
    try {
      aceptacion = enCola(() -> aceptar(cliente, idSolicitud, 1));
      esperarAQueSeBloqueen(1);
      cancelacion = enCola(() -> cancelar(cliente, idSolicitud));
      esperarAQueSeBloqueen(2);
    } finally {
      soltar(retencion);
    }

    int aceptada = aceptacion.get().statusCode();
    int cancelada = cancelacion.get().statusCode();

    // Si gana la aceptación, cancelar sin motivo ya no es una transición: pide
    // motivo (400). Si gana la cancelación, aceptar choca con el estado (409).
    assertThat(List.of(aceptada, cancelada)).contains(HttpStatus.OK.value());
    assertThat(List.of(aceptada, cancelada))
        .containsAnyOf(HttpStatus.CONFLICT.value(), HttpStatus.BAD_REQUEST.value());
    assertThat(estadoActualEnBase(idSolicitud)).isEqualTo(ultimoEstadoDelHistorial(idSolicitud));
    assertThat(cambiosRegistrados(idSolicitud)).isEqualTo(2);
    assertThat(estadoActualEnBase(idSolicitud)).isIn("ACEPTADA", "CANCELADA");
  }

  @Test
  @Timeout(180)
  void laMismaAceptacionDesdeDosPestanasContrataUnaSolaVez() throws Exception {
    NavegadorDePrueba otraSesion = abrirNavegador();
    assertThat(iniciarSesion(otraSesion, CORREO_CLIENTE, CLAVE).statusCode())
        .isEqualTo(HttpStatus.CREATED.value());

    Future<HttpResponse<String>> primera;
    Future<HttpResponse<String>> segunda;

    Connection retencion = retenerLaSolicitud();
    try {
      primera = enCola(() -> aceptar(cliente, idSolicitud, 1));
      esperarAQueSeBloqueen(1);
      segunda = enCola(() -> aceptar(otraSesion, idSolicitud, 1));
      esperarAQueSeBloqueen(2);
    } finally {
      soltar(retencion);
    }

    assertThat(primera.get().statusCode()).isEqualTo(HttpStatus.OK.value());
    // Quien repite su propia aceptación recibe lo que ya contrató, no un error.
    assertThat(segunda.get().statusCode()).isEqualTo(HttpStatus.OK.value());
    assertThat(json(segunda.get()).get("acuerdo")).isEqualTo(json(primera.get()).get("acuerdo"));
    assertThat(acuerdosEnBase()).isOne();
    assertThat(estadoActualEnBase(idSolicitud)).isEqualTo("ACEPTADA");
    assertThat(ultimoEstadoDelHistorial(idSolicitud)).isEqualTo("ACEPTADA");
    assertThat(cambiosRegistrados(idSolicitud)).isEqualTo(2);
  }

  @ParameterizedTest
  @ValueSource(booleans = {true, false})
  @Timeout(180)
  void aceptarYCambiarLaOfertaNoContratanCondicionesNoVistas(boolean cambiaPrimero)
      throws Exception {
    // La misma persona no puede repetir oferta de inmediato: se retrocede la anterior.
    jdbc.update(
        "UPDATE oferta_solicitud SET fecha_propuesta = fecha_propuesta - interval '1 hour'");
    Callable<HttpResponse<String>> cambiar = () -> ofertar(navegador, idSolicitud, 1, "900.00");
    Callable<HttpResponse<String>> aceptar = () -> aceptar(cliente, idSolicitud, 1);
    Future<HttpResponse<String>> primera;
    Future<HttpResponse<String>> segunda;

    Connection retencion = retenerLaSolicitud();
    try {
      primera = enCola(cambiaPrimero ? cambiar : aceptar);
      esperarAQueSeBloqueen(1);
      segunda = enCola(cambiaPrimero ? aceptar : cambiar);
      esperarAQueSeBloqueen(2);
    } finally {
      soltar(retencion);
    }

    assertThat(primera.get().statusCode()).isEqualTo(HttpStatus.OK.value());
    assertThat(segunda.get().statusCode()).isEqualTo(HttpStatus.CONFLICT.value());
    assertThat(codigoDeError(segunda.get()))
        .isEqualTo(cambiaPrimero ? "OFERTA_DESACTUALIZADA" : "TRANSICION_NO_PERMITIDA");
    assertThat(estadoActualEnBase(idSolicitud)).isEqualTo(cambiaPrimero ? "PENDIENTE" : "ACEPTADA");
    assertThat(acuerdosEnBase()).isEqualTo(cambiaPrimero ? 0 : 1);
    assertThat(jdbc.queryForObject("SELECT importe FROM oferta_solicitud", BigDecimal.class))
        .isEqualByComparingTo(cambiaPrimero ? "900.00" : "750.00");
  }

  @Test
  @Timeout(180)
  void dosPeticionesDeContactoSimultaneasNoAbrenDos() throws Exception {
    Future<HttpResponse<String>> delCliente;
    Future<HttpResponse<String>> delPrestador;

    Connection retencion = retenerLaSolicitud();
    try {
      delCliente = enCola(() -> pedirContacto(cliente, idSolicitud));
      esperarAQueSeBloqueen(1);
      delPrestador = enCola(() -> pedirContacto(navegador, idSolicitud));
      esperarAQueSeBloqueen(2);
    } finally {
      soltar(retencion);
    }

    assertThat(delCliente.get().statusCode()).isEqualTo(HttpStatus.OK.value());
    assertThat(codigoDeError(delPrestador.get())).isEqualTo("PETICION_POR_RESPONDER");
    assertThat(jdbc.queryForObject("SELECT count(*) FROM peticion_contacto", Integer.class))
        .isOne();
  }

  @ParameterizedTest
  @ValueSource(booleans = {true, false})
  @Timeout(180)
  void aceptarYRevocarRespetanElOrdenDelPerfil(boolean revocaPrimero) throws Exception {
    HttpResponse<String> respuesta =
        competirConRevocacion(revocaPrimero, () -> aceptar(cliente, idSolicitud, 1));
    assertThat(respuesta.statusCode()).isEqualTo(revocaPrimero ? 409 : 200);
    if (revocaPrimero) {
      assertThat(codigoDeError(respuesta)).isEqualTo("TRANSICION_NO_PERMITIDA");
    }
    assertThat(estadoActualEnBase(idSolicitud)).isEqualTo(revocaPrimero ? "CANCELADA" : "ACEPTADA");
    assertThat(ultimoEstadoDelHistorial(idSolicitud)).isEqualTo(estadoActualEnBase(idSolicitud));
    assertThat(cambiosRegistrados(idSolicitud)).isEqualTo(2);
    assertThat(acuerdosEnBase()).isEqualTo(revocaPrimero ? 0 : 1);
  }

  @ParameterizedTest
  @ValueSource(booleans = {true, false})
  @Timeout(180)
  void crearYRevocarNoDejanPendientes(boolean revocaPrimero) throws Exception {
    HttpResponse<String> respuesta =
        competirConRevocacion(
            revocaPrimero, () -> cliente.post(RUTA_SOLICITUDES, pedidoDeSolicitud(idServicio)));
    assertThat(estadoActualEnBase(idSolicitud)).isEqualTo("CANCELADA");
    assertThat(cambiosRegistrados(idSolicitud)).isEqualTo(2);
    if (revocaPrimero) {
      assertThat(respuesta.statusCode()).isEqualTo(409);
      assertThat(codigoDeError(respuesta)).isEqualTo("VERIFICACION_BASICA_REQUERIDA");
      assertThat(jdbc.queryForObject("SELECT count(*) FROM solicitud_servicio", Integer.class))
          .isOne();
    } else {
      assertThat(respuesta.statusCode()).isEqualTo(201);
      long nueva = idDeSolicitud(respuesta);
      assertThat(estadoActualEnBase(nueva)).isEqualTo("CANCELADA");
      assertThat(ultimoEstadoDelHistorial(nueva)).isEqualTo("CANCELADA");
      assertThat(cambiosRegistrados(nueva)).isEqualTo(2);
    }
  }

  private HttpResponse<String> competirConRevocacion(
      boolean revocaPrimero, Callable<HttpResponse<String>> accion) throws Exception {
    NavegadorDePrueba admin = administradora(CORREO_OTRO_ADMIN);
    Callable<HttpResponse<String>> revocar = () -> revocarBasica(admin);
    Future<HttpResponse<String>> primera;
    Future<HttpResponse<String>> segunda;
    Connection retencion =
        retener(
            "SELECT id_prestador FROM perfil_prestador WHERE id_prestador = ? FOR UPDATE",
            idDe(CORREO));
    try {
      primera = enCola(revocaPrimero ? revocar : accion);
      esperarAQueSeBloqueen(1);
      segunda = enCola(revocaPrimero ? accion : revocar);
      esperarAQueSeBloqueen(2);
    } finally {
      soltar(retencion);
    }
    assertThat((revocaPrimero ? primera : segunda).get().statusCode()).isEqualTo(200);
    return (revocaPrimero ? segunda : primera).get();
  }

  private int acuerdosEnBase() {
    return Objects.requireNonNull(
        jdbc.queryForObject("SELECT count(*) FROM acuerdo_servicio", Integer.class));
  }

  private Connection retenerLaSolicitud() throws SQLException {
    return retener(
        "SELECT id_solicitud_servicio FROM solicitud_servicio WHERE id_solicitud_servicio = ? FOR UPDATE",
        idSolicitud);
  }

  private Connection retener(String consulta, long id) throws SQLException {
    DataSource origen = Objects.requireNonNull(jdbc.getDataSource());
    Connection conexion = origen.getConnection();
    try {
      conexion.setAutoCommit(false);
      try (PreparedStatement retencion = conexion.prepareStatement(consulta)) {
        retencion.setLong(1, id);
        retencion.executeQuery().close();
      }
      return conexion;
    } catch (SQLException | RuntimeException fallo) {
      conexion.close();
      throw fallo;
    }
  }

  private void soltar(Connection retencion) throws SQLException {
    try (Connection cerrable = retencion) {
      cerrable.rollback();
    }
  }

  private Future<HttpResponse<String>> enCola(Callable<HttpResponse<String>> peticion) {
    return hilos.submit(peticion);
  }

  private void esperarAQueSeBloqueen(int cuantas) throws InterruptedException {
    long limite = System.nanoTime() + ESPERA_MAXIMA_MS * 1_000_000L;
    List<String> esperando = consultasBloqueadas();

    while (esperando.size() != cuantas && System.nanoTime() < limite) {
      Thread.sleep(20);
      esperando = consultasBloqueadas();
    }

    assertThat(esperando)
        .as("peticiones esperando un bloqueo tras %d ms", ESPERA_MAXIMA_MS)
        .hasSize(cuantas);
  }

  private List<String> consultasBloqueadas() {
    return jdbc.queryForList(
        """
        SELECT query FROM pg_stat_activity
        WHERE datname = current_database()
          AND wait_event_type = 'Lock'
          AND pid <> pg_backend_pid()
        """,
        String.class);
  }
}
