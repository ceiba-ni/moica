package com.moica.solicitud;

import static org.assertj.core.api.Assertions.assertThat;

import com.moica.NavegadorDePrueba;
import java.math.BigDecimal;
import java.net.http.HttpResponse;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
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
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/**
 * Qué pasa cuando dos acciones tocan a la vez la misma solicitud, el servicio que se pide o los
 * contactos del prestador.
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

  /**
   * El cliente rechaza la conversación desde una pestaña y oferta desde otra. Según cuál se
   * confirme antes, la oferta es anterior al rechazo y no reabre nada, o es posterior y sí.
   */
  @ParameterizedTest
  @ValueSource(booleans = {true, false})
  @Timeout(180)
  void soloLaOfertaConfirmadaDespuesDelRechazoPermiteVolverAPedir(boolean ofertaPrimero)
      throws Exception {
    assertThat(pedirContacto(navegador, idSolicitud).statusCode()).isEqualTo(200);
    Callable<HttpResponse<String>> ofertar = () -> ofertar(cliente, idSolicitud, 1, "700.00");
    Callable<HttpResponse<String>> rechazar =
        () -> responderContacto(cliente, idSolicitud, "rechazo");

    competir(ofertaPrimero ? ofertar : rechazar, ofertaPrimero ? rechazar : ofertar)
        .forEach(respuesta -> assertThat(respuesta.statusCode()).isEqualTo(200));

    HttpResponse<String> insistencia = pedirContacto(navegador, idSolicitud);
    if (ofertaPrimero) {
      assertThat(codigoDeError(insistencia)).isEqualTo("CONTACTO_RECHAZADO");
    } else {
      assertThat(insistencia.statusCode()).isEqualTo(200);
    }
    assertThat(peticionesEnBase()).isEqualTo(ofertaPrimero ? 1 : 2);
  }

  /** Quien fue rechazado insiste mientras llega una oferta, suya o de la contraparte. */
  @ParameterizedTest
  @CsvSource({"true, true", "true, false", "false, true", "false, false"})
  @Timeout(180)
  void insistirMientrasLleganOfertasSoloVeLasDeLaContraparteYaConfirmadas(
      boolean ofertaLaContraparte, boolean ofertaPrimero) throws Exception {
    pedirContacto(navegador, idSolicitud);
    assertThat(responderContacto(cliente, idSolicitud, "rechazo").statusCode()).isEqualTo(200);
    jdbc.update(
        "UPDATE oferta_solicitud SET fecha_propuesta = fecha_propuesta - interval '1 hour'");
    NavegadorDePrueba autor = ofertaLaContraparte ? cliente : navegador;
    Callable<HttpResponse<String>> ofertar = () -> ofertar(autor, idSolicitud, 1, "700.00");
    Callable<HttpResponse<String>> insistir = () -> pedirContacto(navegador, idSolicitud);

    List<HttpResponse<String>> respuestas =
        competir(ofertaPrimero ? ofertar : insistir, ofertaPrimero ? insistir : ofertar);

    assertThat(respuestas.get(ofertaPrimero ? 0 : 1).statusCode()).isEqualTo(200);
    HttpResponse<String> insistencia = respuestas.get(ofertaPrimero ? 1 : 0);
    if (ofertaLaContraparte && ofertaPrimero) {
      assertThat(insistencia.statusCode()).isEqualTo(200);
      assertThat(peticionesEnBase()).isEqualTo(2);
    } else {
      assertThat(codigoDeError(insistencia)).isEqualTo("CONTACTO_RECHAZADO");
      assertThat(peticionesEnBase()).isOne();
    }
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

  // --- El servicio cambia mientras alguien lo solicita ----------------------

  @ParameterizedTest
  @CsvSource({
    "precioReferencia, 1000.00",
    "precioReferencia, 800.01",
    "modalidadPrecio, DESDE",
    "unidadPrecio, HORA",
    "precioNegociable, true"
  })
  @Timeout(180)
  void unaSolicitudQueEsperoNoSeCreaConUnPrecioYaCambiado(String campo, String valor)
      throws Exception {
    publicarA800();

    HttpResponse<String> respuesta =
        solicitarMientras(
            () -> assertThat(editarServicio(Map.of(campo, valor)).statusCode()).isEqualTo(200));

    assertThat(respuesta.statusCode()).isEqualTo(HttpStatus.CONFLICT.value());
    assertThat(codigoDeError(respuesta)).isEqualTo("PRECIO_CAMBIADO");
    assertThat(solicitudesEnBase()).isOne();
  }

  @Test
  @Timeout(180)
  void unaSolicitudQueEsperoNoEntraEnUnServicioYaInactivo() throws Exception {
    HttpResponse<String> respuesta =
        solicitarMientras(
            () -> assertThat(desactivar(idServicio).statusCode()).isEqualTo(HttpStatus.OK.value()));

    assertThat(codigoDeError(respuesta)).isEqualTo("SERVICIO_INACTIVO");
    assertThat(solicitudesEnBase()).isOne();
  }

  @Test
  @Timeout(180)
  void reclasificarORenombrarMientrasSeSolicitaNoAvisaDeUnCambioDePrecio() throws Exception {
    publicarA800();

    HttpResponse<String> respuesta =
        solicitarMientras(
            () ->
                assertThat(
                        editarServicio(
                                Map.of(
                                    "nombre",
                                    "Fugas y desagües",
                                    "idSubcategoriaServicio",
                                    idSubcategoria("Electricidad")))
                            .statusCode())
                    .isEqualTo(HttpStatus.OK.value()));

    assertThat(respuesta.statusCode()).isEqualTo(HttpStatus.CREATED.value());
    JsonNode creada = json(respuesta);
    assertThat(creada.get("nombreServicio").asString()).isEqualTo("Fugas y desagües");
    assertThat(creada.get("precioCambio").asBoolean()).isFalse();
  }

  @Test
  @Timeout(180)
  void unaEdicionEsperaALaSolicitudEnCursoYLaReferenciaSeConserva() throws Exception {
    publicarA800();
    Map<String, Object> pedido = pedidoDeSolicitud(idServicio);
    Future<HttpResponse<String>> creacion;
    Future<HttpResponse<String>> edicion;
    Future<HttpResponse<String>> activacion;

    // La solicitud ya comparó el precio y solo le falta insertarse.
    Connection retencion = retenerTabla("solicitud_servicio IN SHARE MODE");
    try {
      creacion = enCola(() -> cliente.post(RUTA_SOLICITUDES, pedido));
      esperarAQueSeBloqueen(1);
      edicion = enCola(() -> editarServicio(Map.of("precioReferencia", "1000.00")));
      esperarAQueSeBloqueen(2);
      // Activar pide perfil y servicio en el mismo orden: espera, no se cruza.
      activacion = enCola(() -> activar(idServicio));
      esperarAQueSeBloqueen(3);
    } finally {
      soltar(retencion);
    }

    assertThat(creacion.get().statusCode()).isEqualTo(HttpStatus.CREATED.value());
    assertThat(edicion.get().statusCode()).isEqualTo(HttpStatus.OK.value());
    assertThat(activacion.get().statusCode()).isEqualTo(HttpStatus.OK.value());
    JsonNode creada = json(creacion.get());
    assertThat(creada.get("precioCambio").asBoolean()).isFalse();
    JsonNode despues =
        json(cliente.get(RUTA_SOLICITUDES + "/" + creada.get("idSolicitudServicio").asLong()));
    assertThat(despues.get("precioVisto").get("precioReferencia").decimalValue())
        .isEqualByComparingTo("800");
    assertThat(despues.get("precioVigente").get("precioReferencia").decimalValue())
        .isEqualByComparingTo("1000");
    assertThat(despues.get("precioCambio").asBoolean()).isTrue();
  }

  @Test
  @Timeout(180)
  void unaAceptacionQueEsperoGuardaYRespondeElServicioVigente() throws Exception {
    publicarA800();
    Future<HttpResponse<String>> aceptacion;

    Connection retencion = retenerElPerfil();
    try {
      aceptacion = enCola(() -> aceptar(cliente, idSolicitud, 1));
      esperarAQueSeBloqueen(1);
      assertThat(
              editarServicio(Map.of("nombre", "Fugas y desagües", "precioReferencia", "1000.00"))
                  .statusCode())
          .isEqualTo(HttpStatus.OK.value());
    } finally {
      soltar(retencion);
    }

    JsonNode contratada = json(aceptacion.get());
    assertThat(contratada.get("acuerdo").get("nombreServicio").asString())
        .isEqualTo("Fugas y desagües");
    assertThat(contratada.get("precioVigente").get("precioReferencia").decimalValue())
        .isEqualByComparingTo("1000");
  }

  // --- El prestador edita y cambia el estado de su servicio a la vez --------

  @Test
  @Timeout(180)
  void unaActivacionQueEsperoConservaLaEdicionYaConfirmada() throws Exception {
    prepararServicioEn("INACTIVO");
    Future<HttpResponse<String>> activacion;

    Connection retencion = retenerElPerfil();
    try {
      activacion = enCola(() -> activar(idServicio));
      esperarAQueSeBloqueen(1);
      assertThat(editarServicio(edicionCompleta()).statusCode()).isEqualTo(HttpStatus.OK.value());
    } finally {
      soltar(retencion);
    }

    assertThat(activacion.get().statusCode()).isEqualTo(HttpStatus.OK.value());
    JsonNode respuesta = json(activacion.get());
    assertThat(respuesta.get("nombre").asString()).isEqualTo("Fugas y desagües");
    assertThat(respuesta.get("precioReferencia").decimalValue()).isEqualByComparingTo("1000");
    comprobarServicioEditado("ACTIVO");
  }

  @ParameterizedTest
  @CsvSource({"ACTIVO, true", "ACTIVO, false", "INACTIVO, true", "INACTIVO, false"})
  @Timeout(180)
  void editarYCambiarElEstadoALaVezConservaAmbosCambios(String estado, boolean editaPrimero)
      throws Exception {
    prepararServicioEn("ACTIVO".equals(estado) ? "INACTIVO" : "ACTIVO");
    Callable<HttpResponse<String>> editar = () -> editarServicio(edicionCompleta());
    Callable<HttpResponse<String>> cambiar = () -> cambiarEstado(estado);
    Future<HttpResponse<String>> primera;
    Future<HttpResponse<String>> segunda;

    // Las dos llegan hasta la fila del servicio antes de que ninguna pueda escribirla.
    Connection retencion = retenerElServicio();
    try {
      primera = enCola(editaPrimero ? editar : cambiar);
      esperarAQueSeBloqueen(1);
      segunda = enCola(editaPrimero ? cambiar : editar);
      esperarAQueSeBloqueen(2);
    } finally {
      soltar(retencion);
    }

    assertThat(primera.get().statusCode()).isEqualTo(HttpStatus.OK.value());
    assertThat(segunda.get().statusCode()).isEqualTo(HttpStatus.OK.value());
    comprobarServicioEditado(estado);
  }

  @ParameterizedTest
  @CsvSource({"ACTIVO, true", "ACTIVO, false", "INACTIVO, true", "INACTIVO, false"})
  void editarYCambiarElEstadoEnSerieConservaAmbosCambios(String estado, boolean editaPrimero) {
    prepararServicioEn("ACTIVO".equals(estado) ? "INACTIVO" : "ACTIVO");

    if (editaPrimero) {
      assertThat(editarServicio(edicionCompleta()).statusCode()).isEqualTo(HttpStatus.OK.value());
    }
    assertThat(cambiarEstado(estado).statusCode()).isEqualTo(HttpStatus.OK.value());
    if (!editaPrimero) {
      assertThat(editarServicio(edicionCompleta()).statusCode()).isEqualTo(HttpStatus.OK.value());
    }

    comprobarServicioEditado(estado);
  }

  @ParameterizedTest
  @ValueSource(booleans = {true, false})
  @Timeout(180)
  void activarYRevocarRespetanElOrdenDelPerfil(boolean revocaPrimero) throws Exception {
    prepararServicioEn("INACTIVO");

    HttpResponse<String> respuesta =
        competirConRevocacion(revocaPrimero, () -> activar(idServicio));

    assertThat(respuesta.statusCode()).isEqualTo(revocaPrimero ? 409 : 200);
    if (revocaPrimero) {
      assertThat(codigoDeError(respuesta)).isEqualTo("VERIFICACION_BASICA_REQUERIDA");
    }
    assertThat(estadoEnBase(idServicio)).isEqualTo(revocaPrimero ? "INACTIVO" : "ACTIVO");
  }

  // --- La categoría secundaria tampoco se pierde en ese cruce ---------------

  @ParameterizedTest
  @CsvSource({
    "ACTIVO, true, true",
    "ACTIVO, true, false",
    "ACTIVO, false, true",
    "ACTIVO, false, false",
    "INACTIVO, true, true",
    "INACTIVO, true, false",
    "INACTIVO, false, true",
    "INACTIVO, false, false"
  })
  @Timeout(180)
  void cambiarElEstadoALaVezConservaLaSecundariaGuardadaOQuitada(
      String estado, boolean editaPrimero, boolean guarda) throws Exception {
    Short secundaria = prepararSecundaria("ACTIVO".equals(estado) ? "INACTIVO" : "ACTIVO", guarda);
    Callable<HttpResponse<String>> editar = () -> editarServicio(edicionCon(secundaria));
    Callable<HttpResponse<String>> cambiar = () -> cambiarEstado(estado);
    Future<HttpResponse<String>> primera;
    Future<HttpResponse<String>> segunda;

    Connection retencion = retenerElServicio();
    try {
      primera = enCola(editaPrimero ? editar : cambiar);
      esperarAQueSeBloqueen(1);
      segunda = enCola(editaPrimero ? cambiar : editar);
      esperarAQueSeBloqueen(2);
    } finally {
      soltar(retencion);
    }

    assertThat(primera.get().statusCode()).isEqualTo(HttpStatus.OK.value());
    assertThat(segunda.get().statusCode()).isEqualTo(HttpStatus.OK.value());
    comprobarServicioEditado(estado);
    comprobarSecundaria(secundaria);
  }

  @ParameterizedTest
  @ValueSource(booleans = {true, false})
  @Timeout(180)
  void unaActivacionQueEsperoConservaLaSecundariaGuardadaOQuitada(boolean guarda) throws Exception {
    Short secundaria = prepararSecundaria("INACTIVO", guarda);
    Future<HttpResponse<String>> activacion;

    Connection retencion = retenerElPerfil();
    try {
      activacion = enCola(() -> activar(idServicio));
      esperarAQueSeBloqueen(1);
      assertThat(editarServicio(edicionCon(secundaria)).statusCode())
          .isEqualTo(HttpStatus.OK.value());
    } finally {
      soltar(retencion);
    }

    assertThat(activacion.get().statusCode()).isEqualTo(HttpStatus.OK.value());
    comprobarServicioEditado("ACTIVO");
    comprobarSecundaria(secundaria);
  }

  /**
   * Deja el servicio en {@code estado} y devuelve la secundaria que la edición concurrente debe
   * dejar: si la guarda parte sin ninguna, y si la quita parte con una.
   */
  private Short prepararSecundaria(String estado, boolean guarda) {
    prepararServicioEn(estado);
    Short eventos = idCategoria("Eventos");
    if (!guarda) {
      assertThat(editarServicio(Map.of("idCategoriaSecundaria", eventos)).statusCode())
          .isEqualTo(HttpStatus.OK.value());
      return null;
    }
    return eventos;
  }

  private Map<String, Object> edicionCon(Short secundaria) {
    Map<String, Object> cambios = new HashMap<>(edicionCompleta());
    cambios.put("idCategoriaSecundaria", secundaria);
    return cambios;
  }

  private void comprobarSecundaria(Short secundaria) {
    assertThat(
            jdbc.queryForObject(
                "SELECT id_categoria_secundaria FROM servicio_publicado"
                    + " WHERE id_servicio_publicado = ?",
                Short.class,
                idServicio))
        .isEqualTo(secundaria);
  }

  private void prepararServicioEn(String estado) {
    publicarA800();
    assertThat(cambiarEstado(estado).statusCode()).isEqualTo(HttpStatus.OK.value());
  }

  private HttpResponse<String> cambiarEstado(String estado) {
    return "ACTIVO".equals(estado) ? activar(idServicio) : desactivar(idServicio);
  }

  private Map<String, Object> edicionCompleta() {
    return Map.of(
        "nombre",
        "Fugas y desagües",
        "descripcion",
        "Descripción nueva",
        "idSubcategoriaServicio",
        idSubcategoria("Electricidad"),
        "precioReferencia",
        "1000.00",
        "modalidadPrecio",
        "DESDE",
        "unidadPrecio",
        "HORA",
        "precioNegociable",
        true);
  }

  /** Compara la fila guardada, no la respuesta: es ahí donde se perdía la edición. */
  private void comprobarServicioEditado(String estado) {
    Map<String, Object> fila =
        jdbc.queryForMap(
            """
            SELECT estado, nombre, descripcion, id_subcategoria_servicio, precio_referencia,
                   modalidad_precio, unidad_precio, precio_negociable
            FROM servicio_publicado WHERE id_servicio_publicado = ?
            """,
            idServicio);
    assertThat(fila)
        .containsEntry("estado", estado)
        .containsEntry("nombre", "Fugas y desagües")
        .containsEntry("descripcion", "Descripción nueva")
        .containsEntry("id_subcategoria_servicio", idSubcategoria("Electricidad"))
        .containsEntry("precio_referencia", new BigDecimal("1000.00"))
        .containsEntry("modalidad_precio", "DESDE")
        .containsEntry("unidad_precio", "HORA")
        .containsEntry("precio_negociable", true);
  }

  // --- El prestador protege sus contactos mientras alguien mira su perfil ---

  @ParameterizedTest
  @ValueSource(strings = {"PREFERENCIA", "VERIFICACION", "CUENTA"})
  @Timeout(180)
  void unPerfilQueYaSeEstabaLeyendoNoPublicaContactosProtegidosDespues(String proteccion)
      throws Exception {
    assertThat(elegirVisibilidad("SIEMPRE").statusCode()).isEqualTo(HttpStatus.OK.value());
    agregarContacto("8888-0001");
    String perfil = RUTA_PRESTADORES_PUBLICOS + "/" + idDe(CORREO);
    NavegadorDePrueba visitante = abrirNavegador();
    assertThat(visitante.get(perfil).body()).contains("8888-0001");
    Future<HttpResponse<String>> lectura;

    // El perfil ya se leyó como público y la petición espera al listar los servicios.
    Connection retencion = retenerTabla("servicio_publicado IN ACCESS EXCLUSIVE MODE");
    try {
      lectura = enCola(() -> visitante.get(perfil));
      esperarAQueSeBloqueen(1);
      switch (proteccion) {
        case "PREFERENCIA" ->
            assertThat(elegirVisibilidad("TRAS_CONTRATAR").statusCode())
                .isEqualTo(HttpStatus.OK.value());
        case "VERIFICACION" ->
            jdbc.update("UPDATE perfil_prestador SET nivel_verificacion = 'SIN_VERIFICAR'");
        default -> restringirCuenta(CORREO);
      }
      // Por SQL: una cuenta restringida ya no puede editar sus medios.
      jdbc.update(
          """
          INSERT INTO medio_contacto_prestador (id_prestador, contenido, orden_visualizacion)
          VALUES (?, '8888-0002', 1)
          """,
          idDe(CORREO));
    } finally {
      soltar(retencion);
    }

    assertThat(lectura.get().statusCode()).isEqualTo(HttpStatus.OK.value());
    assertThat(lectura.get().body()).doesNotContain("8888-000");
    assertThat(json(lectura.get()).get("contactos").isNull()).isTrue();
    assertThat(visitante.get(perfil).body()).doesNotContain("8888-000");
  }

  private HttpResponse<String> elegirVisibilidad(String visibilidad) {
    return navegador.put(
        "/api/prestador/visibilidad-contactos", Map.of("visibilidad", visibilidad));
  }

  private void agregarContacto(String contenido) {
    assertThat(
            navegador.post("/api/prestador/contactos", Map.of("contenido", contenido)).statusCode())
        .isEqualTo(HttpStatus.CREATED.value());
  }

  private void publicarA800() {
    assertThat(editarServicio(Map.of()).statusCode()).isEqualTo(HttpStatus.OK.value());
  }

  /** Reparación de fugas a C$800 fijos por trabajo, con los cambios que pida la prueba. */
  private HttpResponse<String> editarServicio(Map<String, Object> cambios) {
    Map<String, Object> cuerpo =
        new HashMap<>(
            solicitudDeServicioConPrecio(
                "Reparación de fugas", idSubcategoria("Carpintería"), "800.00"));
    cuerpo.put("moneda", "NIO");
    cuerpo.put("precioNegociable", false);
    cuerpo.putAll(cambios);
    cuerpo.computeIfPresent("precioReferencia", (campo, v) -> new BigDecimal(v.toString()));
    cuerpo.computeIfPresent("precioNegociable", (campo, v) -> Boolean.valueOf(v.toString()));
    return navegador.put(RUTA_SERVICIOS_PROPIOS + "/" + idServicio, cuerpo);
  }

  /** El cliente ya envió el precio que veía y espera por el perfil mientras ocurre el cambio. */
  private HttpResponse<String> solicitarMientras(Runnable cambio) throws Exception {
    Map<String, Object> pedido = pedidoDeSolicitud(idServicio);
    Future<HttpResponse<String>> creacion;
    Connection retencion = retenerElPerfil();
    try {
      creacion = enCola(() -> cliente.post(RUTA_SOLICITUDES, pedido));
      esperarAQueSeBloqueen(1);
      cambio.run();
    } finally {
      soltar(retencion);
    }
    return creacion.get();
  }

  @Test
  @Timeout(180)
  void aceptarElMismoCambioDesdeDosPestanasAgregaUnSoloAcuerdo() throws Exception {
    contratarYProponer("950.00");
    NavegadorDePrueba otraSesion = abrirNavegador();
    iniciarSesion(otraSesion, CORREO_CLIENTE, CLAVE);

    var respuestas =
        competir(
            () -> responderAjuste(cliente, idSolicitud, "aceptacion", 1),
            () -> responderAjuste(otraSesion, idSolicitud, "aceptacion", 1));

    assertThat(respuestas).allMatch(respuesta -> respuesta.statusCode() == 200);
    assertThat(json(respuestas.get(1))).isEqualTo(json(respuestas.get(0)));
    assertThat(acuerdosEnBase()).isEqualTo(2);
  }

  @ParameterizedTest
  @ValueSource(booleans = {true, false})
  @Timeout(180)
  void aceptarYRetirarUnCambioDejanUnSoloDesenlace(boolean aceptaPrimero) throws Exception {
    contratarYProponer("950.00");
    Callable<HttpResponse<String>> aceptar =
        () -> responderAjuste(cliente, idSolicitud, "aceptacion", 1);
    Callable<HttpResponse<String>> retirar =
        () -> responderAjuste(navegador, idSolicitud, "retiro", 1);

    var respuestas = competir(aceptaPrimero ? aceptar : retirar, aceptaPrimero ? retirar : aceptar);

    assertThat(respuestas.get(0).statusCode()).isEqualTo(200);
    assertThat(codigoDeError(respuestas.get(1))).isEqualTo("CAMBIO_NO_VIGENTE");
    assertThat(acuerdosEnBase()).isEqualTo(aceptaPrimero ? 2 : 1);
    assertThat(estadoDelAjuste()).isEqualTo(aceptaPrimero ? "ACEPTADO" : "RETIRADO");
  }

  @Test
  @Timeout(180)
  void quienAceptaMientrasLlegaUnaContraofertaPropiaNoAceptaOtraCifra() throws Exception {
    contratarYProponer("950.00");
    NavegadorDePrueba otraSesion = abrirNavegador();
    iniciarSesion(otraSesion, CORREO_CLIENTE, CLAVE);

    var respuestas =
        competir(
            () -> proponerAjuste(otraSesion, idSolicitud, ajuste(1, 1, "900.00")),
            () -> responderAjuste(cliente, idSolicitud, "aceptacion", 1));

    assertThat(respuestas.get(0).statusCode()).isEqualTo(200);
    assertThat(codigoDeError(respuestas.get(1))).isEqualTo("CAMBIO_DESACTUALIZADO");
    assertThat(acuerdosEnBase()).isOne();
  }

  @Test
  @Timeout(180)
  void dosCambiosPropuestosALaVezNoSeTapan() throws Exception {
    assertThat(aceptar(cliente, idSolicitud, 1).statusCode()).isEqualTo(200);

    var respuestas =
        competir(
            () -> proponerAjuste(navegador, idSolicitud, ajuste(1, 0, "950.00")),
            () -> proponerAjuste(cliente, idSolicitud, ajuste(1, 0, "700.00")));

    assertThat(respuestas.get(0).statusCode()).isEqualTo(200);
    assertThat(codigoDeError(respuestas.get(1))).isEqualTo("CAMBIO_DESACTUALIZADO");
    assertThat(jdbc.queryForObject("SELECT importe FROM ajuste_acuerdo", BigDecimal.class))
        .isEqualByComparingTo("950.00");
  }

  @ParameterizedTest
  @ValueSource(booleans = {true, false})
  @Timeout(180)
  void aceptarUnCambioYCompletarNoCierranSobreOtroImporte(boolean aceptaPrimero) throws Exception {
    contratarYProponer("950.00");
    Callable<HttpResponse<String>> aceptar =
        () -> responderAjuste(cliente, idSolicitud, "aceptacion", 1);
    Callable<HttpResponse<String>> completar =
        () -> completar(navegador, idSolicitud, Map.of("acuerdoVisto", 1, "cambioADescartar", 1));

    var respuestas =
        competir(aceptaPrimero ? aceptar : completar, aceptaPrimero ? completar : aceptar);

    assertThat(respuestas.get(0).statusCode()).isEqualTo(200);
    assertThat(codigoDeError(respuestas.get(1)))
        .isEqualTo(aceptaPrimero ? "ACUERDO_DESACTUALIZADO" : "TRANSICION_NO_PERMITIDA");
    assertThat(estadoDelAjuste()).isEqualTo(aceptaPrimero ? "ACEPTADO" : "DESCARTADO");
    assertThat(acuerdosEnBase()).isEqualTo(aceptaPrimero ? 2 : 1);
  }

  @ParameterizedTest
  @ValueSource(booleans = {true, false})
  @Timeout(180)
  void aceptarUnCambioYCancelarSeAplicanEnOrden(boolean aceptaPrimero) throws Exception {
    contratarYProponer("950.00");
    Callable<HttpResponse<String>> aceptar =
        () -> responderAjuste(cliente, idSolicitud, "aceptacion", 1);
    Callable<HttpResponse<String>> cancelar =
        () -> cancelarConMotivo(navegador, idSolicitud, "Me surgió un imprevisto.");

    var respuestas =
        competir(aceptaPrimero ? aceptar : cancelar, aceptaPrimero ? cancelar : aceptar);

    assertThat(respuestas.get(0).statusCode()).isEqualTo(200);
    if (aceptaPrimero) {
      assertThat(respuestas.get(1).statusCode()).isEqualTo(200);
    } else {
      assertThat(codigoDeError(respuestas.get(1))).isEqualTo("TRANSICION_NO_PERMITIDA");
    }
    assertThat(estadoDelAjuste()).isEqualTo(aceptaPrimero ? "ACEPTADO" : "DESCARTADO");
    assertThat(acuerdosEnBase()).isEqualTo(aceptaPrimero ? 2 : 1);
  }

  private void contratarYProponer(String importe) {
    assertThat(aceptar(cliente, idSolicitud, 1).statusCode()).isEqualTo(200);
    assertThat(proponerAjuste(navegador, idSolicitud, ajuste(1, 0, importe)).statusCode())
        .isEqualTo(200);
  }

  private String estadoDelAjuste() {
    return jdbc.queryForObject("SELECT estado FROM ajuste_acuerdo", String.class);
  }

  private int solicitudesEnBase() {
    return Objects.requireNonNull(
        jdbc.queryForObject("SELECT count(*) FROM solicitud_servicio", Integer.class));
  }

  private Connection retenerElPerfil() throws SQLException {
    return retener(
        "SELECT id_prestador FROM perfil_prestador WHERE id_prestador = ? FOR UPDATE",
        idDe(CORREO));
  }

  private Connection retenerElServicio() throws SQLException {
    return retener(
        "SELECT id_servicio_publicado FROM servicio_publicado WHERE id_servicio_publicado = ? FOR UPDATE",
        idServicio);
  }

  private Connection retenerTabla(String tablaYModo) throws SQLException {
    Connection conexion = Objects.requireNonNull(jdbc.getDataSource()).getConnection();
    try {
      conexion.setAutoCommit(false);
      try (Statement retencion = conexion.createStatement()) {
        retencion.execute("LOCK TABLE " + tablaYModo);
      }
      return conexion;
    } catch (SQLException | RuntimeException fallo) {
      conexion.close();
      throw fallo;
    }
  }

  private HttpResponse<String> competirConRevocacion(
      boolean revocaPrimero, Callable<HttpResponse<String>> accion) throws Exception {
    NavegadorDePrueba admin = administradora(CORREO_OTRO_ADMIN);
    Callable<HttpResponse<String>> revocar = () -> revocarBasica(admin);
    Future<HttpResponse<String>> primera;
    Future<HttpResponse<String>> segunda;
    Connection retencion = retenerElPerfil();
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

  /** Dos peticiones que esperan la misma solicitud y se atienden en ese orden. */
  private List<HttpResponse<String>> competir(
      Callable<HttpResponse<String>> primera, Callable<HttpResponse<String>> segunda)
      throws Exception {
    Future<HttpResponse<String>> antes;
    Future<HttpResponse<String>> despues;
    Connection retencion = retenerLaSolicitud();
    try {
      antes = enCola(primera);
      esperarAQueSeBloqueen(1);
      despues = enCola(segunda);
      esperarAQueSeBloqueen(2);
    } finally {
      soltar(retencion);
    }
    return List.of(antes.get(), despues.get());
  }

  private int peticionesEnBase() {
    return Objects.requireNonNull(
        jdbc.queryForObject("SELECT count(*) FROM peticion_contacto", Integer.class));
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
