package com.moica.calificacion;

import static org.assertj.core.api.Assertions.assertThat;

import com.moica.NavegadorDePrueba;
import java.net.http.HttpResponse;
import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** El contador de trabajos completados del perfil público (#121). */
class TrabajosCompletadosIT extends EscenarioDeCalificacion {

  private static final String CORREO_OTRO_PRESTADOR = "otro.prestador@moica.test";

  @Test
  void cuentaSoloLoCompletadoComoPrestadorConOSinCalificacion() {
    assertThat(perfil().get("trabajosCompletados").asLong()).isZero();

    long calificada = solicitudCompletada();
    assertThat(calificar(cliente, calificada, 5).statusCode())
        .isEqualTo(HttpStatus.CREATED.value());
    solicitudCompletada();
    contratarComoClienteYTerminar();

    // Ninguno de estos estados suma.
    enviarSolicitud(cliente, idServicio);
    long rechazada = idDeSolicitud(enviarSolicitud(cliente, idServicio));
    assertThat(rechazar(navegador, rechazada).statusCode()).isEqualTo(HttpStatus.OK.value());
    long retirada = idDeSolicitud(enviarSolicitud(cliente, idServicio));
    assertThat(cancelar(cliente, retirada).statusCode()).isEqualTo(HttpStatus.OK.value());
    assertThat(cancelarConMotivo(cliente, solicitudAceptada(), "Ya no lo necesito").statusCode())
        .isEqualTo(HttpStatus.OK.value());
    long aceptada = solicitudAceptada();

    comprobarContadores(2, 1);

    assertThat(completar(navegador, aceptada).statusCode()).isEqualTo(HttpStatus.OK.value());
    comprobarContadores(3, 1);
    comprobarContadores(3, 1);
  }

  @Test
  void elTotalNoDependeDeLosServiciosVisiblesYNoExponeDeDondeSale() {
    solicitudCompletada();
    assertThat(desactivar(idServicio).statusCode()).isEqualTo(HttpStatus.OK.value());
    dejarDisponible("NO_DISPONIBLE");

    HttpResponse<String> respuesta =
        abrirNavegador().get(RUTA_PRESTADORES_PUBLICOS + "/" + idDe(CORREO));
    JsonNode perfil = json(respuesta);

    assertThat(perfil.get("servicios")).isEmpty();
    assertThat(perfil.get("portafolio")).isEmpty();
    assertThat(perfil.get("trabajosCompletados").asLong()).isEqualTo(1);
    assertThat(respuesta.body())
        .doesNotContain("idSolicitud")
        .doesNotContain("idCliente")
        .doesNotContain("descripcionNecesidad")
        .doesNotContain("portón verde")
        .doesNotContain(CORREO_CLIENTE);
  }

  private void comprobarContadores(long trabajos, long calificaciones) {
    JsonNode perfil = perfil();
    assertThat(perfil.get("trabajosCompletados").asLong()).isEqualTo(trabajos);
    assertThat(perfil.get("reputacionPrestador").get("cantidad").asLong())
        .isEqualTo(calificaciones);
  }

  private JsonNode perfil() {
    HttpResponse<String> respuesta =
        abrirNavegador().get(RUTA_PRESTADORES_PUBLICOS + "/" + idDe(CORREO));
    assertThat(respuesta.statusCode()).isEqualTo(HttpStatus.OK.value());
    return json(respuesta);
  }

  /** La misma cuenta contrata a otra persona. El nivel se proyecta con SQL: aquí no se prueba. */
  private void contratarComoClienteYTerminar() {
    NavegadorDePrueba otro = cuentaAutenticada(CORREO_OTRO_PRESTADOR);
    Map<String, Object> perfil = new HashMap<>(solicitudDePerfil());
    perfil.put("nombrePublico", "Electricidad del Norte");
    assertThat(otro.post(RUTA_PERFIL, perfil).statusCode()).isEqualTo(HttpStatus.CREATED.value());
    jdbc.update(
        "UPDATE perfil_prestador SET nivel_verificacion = 'VERIFICADO_BASICO'"
            + " WHERE id_prestador = ?",
        idDe(CORREO_OTRO_PRESTADOR));
    long servicio =
        idDe(crearServicio(otro, "Cambio de tomacorrientes", idSubcategoria("Electricidad")));
    assertThat(
            otro.put(
                    RUTA_SERVICIOS_PROPIOS + "/" + servicio + "/estado", Map.of("estado", "ACTIVO"))
                .statusCode())
        .isEqualTo(HttpStatus.OK.value());

    long contratada = idDeSolicitud(enviarSolicitud(navegador, servicio));
    assertThat(contratar(otro, navegador, contratada).statusCode())
        .isEqualTo(HttpStatus.OK.value());
    assertThat(completar(otro, contratada).statusCode()).isEqualTo(HttpStatus.OK.value());
  }
}
