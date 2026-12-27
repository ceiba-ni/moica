package com.moica.solicitud;

import static org.assertj.core.api.Assertions.assertThat;

import com.moica.NavegadorDePrueba;
import com.moica.servicio.EscenarioDeServicio;
import java.math.BigDecimal;
import java.net.http.HttpResponse;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.Map;
import org.springframework.http.HttpStatus;

/**
 * Punto de partida de las pruebas del ciclo de solicitudes.
 *
 * <p>Parte del escenario de servicios: el prestador de la sesión ya tiene perfil. Aquí se publica
 * un servicio contratable y se abre un cliente distinto.
 */
public abstract class EscenarioDeSolicitud extends EscenarioDeServicio {

  protected static final String RUTA_SOLICITUDES = "/api/solicitudes";
  protected static final String CORREO_CLIENTE = "cliente@moica.test";
  protected static final String CORREO_TERCERO = "tercero@moica.test";

  protected long basica;

  protected HttpResponse<String> revocarBasica(NavegadorDePrueba desde) {
    return desde.post(
        RUTA_REVISION + "/" + basica + "/revocacion",
        Map.of("observacion", "Nota privada del expediente"));
  }

  protected long publicarServicioActivo() {
    basica = aprobarBasica(administradora(CORREO_ADMIN));
    long id = idDe(crearServicio("Reparación de fugas"));
    assertThat(activar(id).statusCode()).isEqualTo(HttpStatus.OK.value());
    return id;
  }

  protected NavegadorDePrueba clienteAutenticado() {
    return cuentaAutenticada(CORREO_CLIENTE);
  }

  protected NavegadorDePrueba cuentaAutenticada(String correo) {
    NavegadorDePrueba persona = abrirNavegador();
    registrar(persona, correo, CLAVE);
    assertThat(iniciarSesion(persona, correo, CLAVE).statusCode())
        .isEqualTo(HttpStatus.CREATED.value());
    return persona;
  }

  protected Map<String, Object> pedidoDeSolicitud(long idServicio) {
    Map<String, Object> cuerpo = new HashMap<>();
    cuerpo.put("idServicioPublicado", idServicio);
    cuerpo.put("descripcionNecesidad", "Se fugará el lavamanos del baño principal.");
    cuerpo.put("idMunicipio", idMunicipioManagua());
    cuerpo.put("indicacionUbicacion", "De la UCA dos cuadras al lago, portón verde.");
    cuerpo.put("fechaPreferida", LocalDate.of(2026, 9, 15).toString());
    cuerpo.put("precioVisto", precioPublicado(idServicio));
    return cuerpo;
  }

  protected HttpResponse<String> enviarSolicitud(NavegadorDePrueba desde, long idServicio) {
    HttpResponse<String> respuesta = desde.post(RUTA_SOLICITUDES, pedidoDeSolicitud(idServicio));
    assertThat(respuesta.statusCode()).isEqualTo(HttpStatus.CREATED.value());
    return respuesta;
  }

  protected long idDeSolicitud(HttpResponse<String> respuesta) {
    return json(respuesta).get("idSolicitudServicio").asLong();
  }

  protected String estadoActualEnBase(long idSolicitud) {
    return jdbc.queryForObject(
        "SELECT estado_actual FROM solicitud_servicio WHERE id_solicitud_servicio = ?",
        String.class,
        idSolicitud);
  }

  protected String ultimoEstadoDelHistorial(long idSolicitud) {
    return jdbc.queryForObject(
        """
        SELECT estado_nuevo FROM cambio_estado_solicitud
        WHERE id_solicitud_servicio = ?
        ORDER BY fecha_cambio DESC, id_cambio_estado_solicitud DESC
        LIMIT 1
        """,
        String.class,
        idSolicitud);
  }

  protected int cambiosRegistrados(long idSolicitud) {
    Integer cambios =
        jdbc.queryForObject(
            "SELECT count(*) FROM cambio_estado_solicitud WHERE id_solicitud_servicio = ?",
            Integer.class,
            idSolicitud);
    assertThat(cambios).isNotNull();
    return cambios;
  }

  /** El precio tal como lo devuelve el detalle público, que es lo que la persona tiene delante. */
  protected Map<String, Object> precioPublicado(long idServicio) {
    Map<String, Object> fila =
        jdbc.queryForMap(
            """
            SELECT precio_referencia, moneda, modalidad_precio, unidad_precio,
                   unidad_personalizada, precio_negociable
            FROM servicio_publicado WHERE id_servicio_publicado = ?
            """,
            idServicio);
    Map<String, Object> precio = new HashMap<>();
    Object modalidad = fila.get("modalidad_precio");
    precio.put("precioReferencia", fila.get("precio_referencia"));
    precio.put("moneda", fila.get("moneda"));
    precio.put(
        "modalidadPrecio",
        modalidad != null
            ? modalidad
            : fila.get("precio_referencia") == null ? "A_CONVENIR" : "REFERENCIA");
    precio.put("unidadPrecio", fila.get("unidad_precio"));
    precio.put("unidadPersonalizada", fila.get("unidad_personalizada"));
    // A convenir es negociable por definición, aunque la columna quede vacía.
    precio.put(
        "precioNegociable",
        "A_CONVENIR".equals(precio.get("modalidadPrecio")) ? true : fila.get("precio_negociable"));
    return precio;
  }

  protected static final OffsetDateTime HORARIO =
      OffsetDateTime.of(2099, 1, 20, 9, 0, 0, 0, ZoneOffset.ofHours(-6));

  /** Una oferta por el trabajo completo. Cada prueba cambia lo que le importa. */
  protected Map<String, Object> oferta(int revisionVista, String importe) {
    Map<String, Object> cuerpo = new HashMap<>();
    cuerpo.put("revisionVista", revisionVista);
    cuerpo.put("importe", new BigDecimal(importe));
    cuerpo.put("unidadPrecio", "TRABAJO");
    cuerpo.put("alcance", "Cambiar el sifón y sellar la fuga.");
    cuerpo.put("fechaServicio", HORARIO.toString());
    return cuerpo;
  }

  protected HttpResponse<String> ofertar(
      NavegadorDePrueba desde, long idSolicitud, Map<String, Object> oferta) {
    return desde.post(RUTA_SOLICITUDES + "/" + idSolicitud + "/oferta", oferta);
  }

  protected HttpResponse<String> ofertar(
      NavegadorDePrueba desde, long idSolicitud, int revisionVista, String importe) {
    return ofertar(desde, idSolicitud, oferta(revisionVista, importe));
  }

  protected HttpResponse<String> aceptar(NavegadorDePrueba desde, long idSolicitud, int revision) {
    return desde.post(
        RUTA_SOLICITUDES + "/" + idSolicitud + "/aceptacion", Map.of("revision", revision));
  }

  /** El camino corto hasta contratar: el prestador oferta y el cliente acepta esa oferta. */
  protected HttpResponse<String> contratar(
      NavegadorDePrueba prestador, NavegadorDePrueba cliente, long idSolicitud) {
    assertThat(ofertar(prestador, idSolicitud, 0, "750.00").statusCode())
        .isEqualTo(HttpStatus.OK.value());
    return aceptar(cliente, idSolicitud, 1);
  }

  /** Un cambio que solo toca el precio. Cada prueba agrega o quita lo que le importa. */
  protected Map<String, Object> ajuste(int acuerdoVisto, int revisionVista, String importe) {
    Map<String, Object> cuerpo = new HashMap<>();
    cuerpo.put("acuerdoVisto", acuerdoVisto);
    cuerpo.put("revisionVista", revisionVista);
    cuerpo.put("precio", Map.of("importe", new BigDecimal(importe), "unidadPrecio", "TRABAJO"));
    cuerpo.put("motivo", "El cable está quemado y hay que cambiarlo.");
    return cuerpo;
  }

  protected HttpResponse<String> proponerAjuste(
      NavegadorDePrueba desde, long idSolicitud, Map<String, Object> ajuste) {
    return desde.post(RUTA_SOLICITUDES + "/" + idSolicitud + "/ajuste", ajuste);
  }

  /** {@code respuesta} es aceptacion, rechazo o retiro. */
  protected HttpResponse<String> responderAjuste(
      NavegadorDePrueba desde, long idSolicitud, String respuesta, int revision) {
    return desde.post(
        RUTA_SOLICITUDES + "/" + idSolicitud + "/ajuste/" + respuesta,
        Map.of("revision", revision));
  }

  protected HttpResponse<String> pedirContacto(NavegadorDePrueba desde, long idSolicitud) {
    return desde.post(RUTA_SOLICITUDES + "/" + idSolicitud + "/contacto", Map.of());
  }

  /** Responde la última petición de contacto; {@code respuesta} es autorizacion o rechazo. */
  protected HttpResponse<String> responderContacto(
      NavegadorDePrueba desde, long idSolicitud, String respuesta) {
    long idPeticion =
        json(desde.get(RUTA_SOLICITUDES + "/" + idSolicitud))
            .get("peticionContacto")
            .get("idPeticionContacto")
            .asLong();
    return desde.post(
        RUTA_SOLICITUDES + "/" + idSolicitud + "/contacto/" + idPeticion + "/" + respuesta,
        Map.of());
  }

  protected HttpResponse<String> rechazar(NavegadorDePrueba desde, long idSolicitud) {
    return desde.post(RUTA_SOLICITUDES + "/" + idSolicitud + "/rechazo", Map.of());
  }

  protected HttpResponse<String> cancelar(NavegadorDePrueba desde, long idSolicitud) {
    return desde.post(RUTA_SOLICITUDES + "/" + idSolicitud + "/cancelacion", Map.of());
  }

  protected HttpResponse<String> cancelarConMotivo(
      NavegadorDePrueba desde, long idSolicitud, String motivo) {
    return desde.post(
        RUTA_SOLICITUDES + "/" + idSolicitud + "/cancelacion", Map.of("motivo", motivo));
  }

  /** Completa sobre el primer acuerdo y sin cambios pendientes, que es lo habitual. */
  protected HttpResponse<String> completar(NavegadorDePrueba desde, long idSolicitud) {
    return completar(desde, idSolicitud, Map.of("acuerdoVisto", 1));
  }

  protected HttpResponse<String> completar(
      NavegadorDePrueba desde, long idSolicitud, Map<String, Object> visto) {
    return desde.post(RUTA_SOLICITUDES + "/" + idSolicitud + "/completado", visto);
  }
}
