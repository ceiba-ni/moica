package com.moica.calificacion;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;

import com.moica.calificacion.service.ComentariosPublicosService;
import com.moica.comun.error.ErrorDeAplicacion;
import com.moica.servicio.service.DescubrimientoDeServiciosService;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.util.AopTestUtils;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * El permiso del perfil y los comentarios salen del mismo instante (#120, hallazgo O-01).
 *
 * <p>No hay hilos: el cambio se confirma en otra conexión en un punto fijo, justo después de
 * comprobar que el perfil es público y antes de leer sus comentarios.
 */
class LecturaDeComentariosCoherenteIT extends EscenarioDeComentarios {

  private static final String TEXTO = "Marcador xilofonia: dejó todo limpio.";

  private static final String OCULTAR_PERFIL =
      "UPDATE perfil_prestador SET nivel_verificacion = 'SIN_VERIFICAR';";
  private static final String MOSTRAR_PERFIL =
      "UPDATE perfil_prestador SET nivel_verificacion = 'VERIFICADO_BASICO';";
  private static final String PUBLICAR =
      "UPDATE calificacion_usuario SET visibilidad = 'PUBLICO_ANONIMO', fecha_visibilidad = now();";
  private static final String PRIVATIZAR =
      "UPDATE calificacion_usuario SET visibilidad = 'PRIVADO';";

  @Autowired private ComentariosPublicosService comentarios;
  @Autowired private PlatformTransactionManager transacciones;
  @MockitoSpyBean private DescubrimientoDeServiciosService descubrimiento;

  private long idPrestador;

  @BeforeEach
  void comentar() {
    solicitudComentada(cliente, TEXTO, PRIVADO);
    idPrestador = idDe(CORREO);
  }

  /** Antes: perfil visible, texto privado. Después: perfil oculto. Nunca se pudo leer. */
  @Test
  void noEntregaUnTextoQueNuncaSePudoLeer() {
    trasComprobarElPermiso(OCULTAR_PERFIL + PUBLICAR);

    HttpResponse<String> enCurso = comentariosVistosPor(abrirNavegador());

    assertThat(enCurso.body()).doesNotContain("xilofonia");
    assertThat(comentariosVistosPor(abrirNavegador()).statusCode())
        .isEqualTo(HttpStatus.NOT_FOUND.value());
  }

  /** Al revés tampoco: quien preguntó con el perfil oculto recibe 404 o la lista sin el texto. */
  @Test
  void laTransicionInversaTampocoLoEntrega() {
    jdbc.execute(PUBLICAR + OCULTAR_PERFIL);
    trasComprobarElPermiso(MOSTRAR_PERFIL + PRIVATIZAR);

    assertThat(comentariosVistosPor(abrirNavegador()).body()).doesNotContain("xilofonia");
    HttpResponse<String> despues = comentariosVistosPor(abrirNavegador());
    assertThat(despues.statusCode()).isEqualTo(HttpStatus.OK.value());
    assertThat(despues.body()).doesNotContain("xilofonia");
  }

  /** Control: lo que sí era público al preguntar se puede entregar, y deja de estarlo después. */
  @Test
  void loQueEraPublicoAlPreguntarSeEntregaYLuegoNo() {
    jdbc.execute(PUBLICAR);
    trasComprobarElPermiso(OCULTAR_PERFIL);

    assertThat(comentariosVistosPor(abrirNavegador()).body()).contains("xilofonia");
    assertThat(comentariosVistosPor(abrirNavegador()).statusCode())
        .isEqualTo(HttpStatus.NOT_FOUND.value());
  }

  /** Quien llama con su propia transacción no le presta a la lectura ni su mezcla ni su pasado. */
  @ParameterizedTest
  @EnumSource(names = {"READ_COMMITTED", "REPEATABLE_READ"})
  void noHeredaLaInstantaneaDeQuienLlama(Isolation aislamiento) {
    TransactionTemplate llamador = new TransactionTemplate(transacciones);
    llamador.setIsolationLevel(aislamiento.value());

    llamador.executeWithoutResult(
        estado -> {
          assertThat(comentarios.publicadosSobre(idPrestador, 0).comentarios()).isEmpty();
          abrirInstantanea();
          trasComprobarElPermiso(OCULTAR_PERFIL + PUBLICAR);
          assertThat(comentarios.publicadosSobre(idPrestador, 0).comentarios()).isEmpty();
          assertThatThrownBy(() -> comentarios.publicadosSobre(idPrestador, 0))
              .isInstanceOf(ErrorDeAplicacion.class);
          enOtraTransaccion(MOSTRAR_PERFIL);
          assertThat(comentarios.publicadosSobre(idPrestador, 0).comentarios()).hasSize(1);
          enOtraTransaccion(PRIVATIZAR);
          assertThat(comentarios.publicadosSobre(idPrestador, 0).comentarios()).isEmpty();
        });
  }

  // --- Apoyos ----------------------------------------------------------------

  /** Solo la siguiente lectura: las demás siguen su curso normal. */
  private void trasComprobarElPermiso(String cambio) {
    DescubrimientoDeServiciosService espia = AopTestUtils.getUltimateTargetObject(descubrimiento);
    doAnswer(
            lectura -> {
              Object permiso = lectura.callRealMethod();
              enOtraTransaccion(cambio);
              return permiso;
            })
        .doCallRealMethod()
        .when(espia)
        .prestadorVisible(any());
  }

  /** En REPEATABLE READ la instantánea empieza con la primera consulta, no al abrir. */
  private void abrirInstantanea() {
    assertThat(jdbc.queryForObject("SELECT count(*) FROM calificacion_usuario", Long.class))
        .isEqualTo(1);
  }

  private void enOtraTransaccion(String cambio) {
    TransactionTemplate aparte = new TransactionTemplate(transacciones);
    aparte.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    aparte.executeWithoutResult(estado -> jdbc.execute(cambio));
  }
}
