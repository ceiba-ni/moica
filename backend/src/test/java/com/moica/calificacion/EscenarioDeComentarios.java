package com.moica.calificacion;

import static org.assertj.core.api.Assertions.assertThat;

import com.moica.NavegadorDePrueba;
import com.moica.moderacion.EscenarioDeMedidas;
import java.net.http.HttpResponse;
import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.springframework.http.HttpStatus;

/** Comentarios con sus tres privacidades, su lectura pública y su reporte. */
public abstract class EscenarioDeComentarios extends EscenarioDeMedidas {

  protected static final String AUTORA = "Zoraida Autora Quintanilla";

  protected static final String PRIVADO = "PRIVADO";
  protected static final String ANONIMO = "PUBLICO_ANONIMO";
  protected static final String CON_NOMBRE = "PUBLICO_CON_NOMBRE";

  /**
   * Un comentario retirado y su caso se referencian entre sí. El resto de pruebas borra tabla por
   * tabla y no podría empezar por ninguna de las dos.
   */
  @AfterEach
  void soltarLosRetiros() {
    jdbc.update("UPDATE calificacion_usuario SET id_caso_retiro = NULL");
  }

  /** Una solicitud completada y calificada por el cliente con esa privacidad. */
  protected long solicitudComentada(NavegadorDePrueba autor, String comentario, String privacidad) {
    long idSolicitud = solicitudCompletadaPor(autor);
    HttpResponse<String> respuesta = calificar(autor, idSolicitud, 4, comentario, privacidad);
    assertThat(respuesta.statusCode()).as(respuesta.body()).isEqualTo(HttpStatus.CREATED.value());
    return idSolicitud;
  }

  protected long solicitudCompletadaPor(NavegadorDePrueba autor) {
    long idSolicitud = idDeSolicitud(enviarSolicitud(autor, idServicio));
    assertThat(contratar(navegador, autor, idSolicitud).statusCode())
        .isEqualTo(HttpStatus.OK.value());
    assertThat(completar(navegador, idSolicitud).statusCode()).isEqualTo(HttpStatus.OK.value());
    return idSolicitud;
  }

  /** Con {@code valor} nulo es la versión anterior de la aplicación: ni privacidad ni cuenta. */
  protected HttpResponse<String> calificar(
      NavegadorDePrueba desde, long idSolicitud, int puntuacion, String comentario, Object valor) {
    Map<String, Object> cuerpo = new HashMap<>();
    cuerpo.put("puntuacion", puntuacion);
    cuerpo.put("comentario", comentario);
    if (valor != null) {
      cuerpo.put("visibilidad", valor);
      declarando(desde);
    }
    return desde.post(rutaDeCalificacion(idSolicitud), cuerpo);
  }

  protected String rutaDeCalificacion(long idSolicitud) {
    return RUTA_SOLICITUDES + "/" + idSolicitud + "/calificacion";
  }

  protected HttpResponse<String> elegir(
      NavegadorDePrueba desde, long idSolicitud, String privacidad, Integer revision) {
    Map<String, Object> cuerpo = new HashMap<>();
    cuerpo.put("visibilidad", privacidad);
    cuerpo.put("revision", revision);
    return declarando(desde).put(rutaDeCalificacion(idSolicitud) + "/visibilidad", cuerpo);
  }

  protected String rutaDeComentarios() {
    return "/api/prestadores/" + idDe(CORREO) + "/comentarios";
  }

  protected HttpResponse<String> comentariosVistosPor(NavegadorDePrueba desde) {
    return desde.get(rutaDeComentarios());
  }

  protected int cuantosSePublican() {
    return json(comentariosVistosPor(abrirNavegador())).get("comentarios").size();
  }

  /** La referencia sale de la base: la de un comentario que no se publica no la da ninguna ruta. */
  protected String referenciaDe(long idSolicitud) {
    return jdbc.queryForObject(
        """
        SELECT referencia_publica::text FROM calificacion_usuario
        WHERE id_solicitud_servicio = ? AND rol_calificado = 'PRESTADOR'
        """,
        String.class,
        idSolicitud);
  }

  protected HttpResponse<String> reportarComentario(NavegadorDePrueba desde, String referencia) {
    return declarando(desde)
        .post(
            "/api/comentarios/" + referencia + "/reporte",
            Map.of("motivo", MOTIVO, "descripcion", DESCRIPCION));
  }

  protected HttpResponse<String> decidir(NavegadorDePrueba desde, long idCaso, String accion) {
    return declarando(desde)
        .post(
            rutaDeExpediente(idCaso) + "/comentario/" + accion,
            Map.of("motivo", "Expone un teléfono."));
  }

  /**
   * Como la aplicación real, declara para qué cuenta cree actuar. Si la prueba ya declaró una, se
   * respeta: es una pestaña que se quedó con la cuenta anterior.
   */
  private NavegadorDePrueba declarando(NavegadorDePrueba desde) {
    if (!desde.declaraCuenta()) {
      HttpResponse<String> sesion = desde.get("/api/auth/sesion");
      if (sesion.statusCode() == HttpStatus.OK.value()) {
        desde.declarandoCuenta(json(sesion).get("usuario").get("idUsuario").asLong());
      }
    }
    return desde;
  }

  /** Un caso sobre ese comentario, llevado por esa administradora y cerrado con ese resultado. */
  protected long casoCerrado(
      NavegadorDePrueba admin, NavegadorDePrueba reportante, long idSolicitud, String resultado) {
    long idCaso = idDeCaso(reportarComentario(reportante, referenciaDe(idSolicitud)));
    assertThat(asignar(admin, idCaso, idDe(CORREO_ADMIN)).statusCode())
        .isEqualTo(HttpStatus.OK.value());
    assertThat(iniciarRevision(admin, idCaso).statusCode()).isEqualTo(HttpStatus.OK.value());
    assertThat(cerrar(admin, idCaso, resultado).statusCode()).isEqualTo(HttpStatus.OK.value());
    return idCaso;
  }
}
