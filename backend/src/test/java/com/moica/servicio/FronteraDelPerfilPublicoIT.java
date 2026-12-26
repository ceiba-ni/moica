package com.moica.servicio;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;

import com.moica.calificacion.service.ReputacionService;
import com.moica.comun.error.ErrorDeAplicacion;
import com.moica.prestador.service.MedioContactoService;
import com.moica.servicio.dto.PerfilPublicoDePrestador;
import com.moica.servicio.dto.ResumenPublicoDeServicio;
import com.moica.servicio.service.DescubrimientoDeServiciosService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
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
 * El perfil público pedido desde una transacción ajena (#115, revisión R2; #159).
 *
 * <p>Decide quién ve los contactos con lo confirmado en ese instante y lee el resto en un solo
 * momento, sin importar qué instantánea tenga abierta quien llama. No hay hilos: los cambios
 * concurrentes se confirman en otra conexión, en un punto fijo de la lectura.
 *
 * <p>Las aserciones sobre contactos solo dicen si se publican o no, para que un fallo tampoco
 * imprima su contenido.
 */
class FronteraDelPerfilPublicoIT extends EscenarioDeServicio {

  private static final String PUBLICAR =
      "UPDATE perfil_prestador SET visibilidad_contactos = 'SIEMPRE'";
  private static final String PROTEGER =
      "UPDATE perfil_prestador SET visibilidad_contactos = 'TRAS_CONTRATAR'";

  @Autowired private DescubrimientoDeServiciosService descubrimiento;
  @Autowired private MedioContactoService contactos;
  @Autowired private PlatformTransactionManager transacciones;
  @MockitoSpyBean private ReputacionService reputaciones;

  private long idPrestador;

  @BeforeEach
  void publicarPerfil() {
    aprobarBasica(administradora(CORREO_ADMIN));
    idPrestador = idDe(CORREO);
    assertThat(activar(idDe(crearServicio("Público"))).statusCode())
        .isEqualTo(HttpStatus.OK.value());
    jdbc.update(
        "INSERT INTO medio_contacto_prestador (id_prestador, contenido) VALUES (?, 'sintético')",
        idPrestador);
    jdbc.update(PUBLICAR);
  }

  @ParameterizedTest
  @CsvSource({
    "READ_COMMITTED, PREFERENCIA",
    "READ_COMMITTED, VERIFICACION",
    "READ_COMMITTED, CUENTA",
    "REPEATABLE_READ, PREFERENCIA",
    "REPEATABLE_READ, VERIFICACION",
    "REPEATABLE_READ, CUENTA"
  })
  void protegerLosContactosAlcanzaAQuienTeniaUnaInstantaneaAnterior(
      Isolation aislamiento, String proteccion) {
    llamador(aislamiento)
        .executeWithoutResult(
            estado -> {
              abrirInstantanea();
              assertThat(elPerfilPublicaContactos()).isTrue();

              enOtraTransaccion(
                  switch (proteccion) {
                    case "PREFERENCIA" -> PROTEGER;
                    case "VERIFICACION" ->
                        "UPDATE perfil_prestador SET nivel_verificacion = 'SIN_VERIFICAR'";
                    default ->
                        "UPDATE usuario SET estado_cuenta = 'RESTRINGIDA_TEMPORAL' WHERE id_usuario = "
                            + idPrestador;
                  });

              assertThat(elPerfilPublicaContactos()).as("perfil").isFalse();
              assertThat(contactos.publicadosPor(idPrestador).isPresent()).as("permiso").isFalse();
            });
  }

  /** La misma regla al revés: vale el permiso vigente, no el más restrictivo de los dos. */
  @ParameterizedTest
  @EnumSource(names = {"READ_COMMITTED", "REPEATABLE_READ"})
  void publicarlosTambienValeDesdeQueSeConfirma(Isolation aislamiento) {
    jdbc.update(PROTEGER);
    llamador(aislamiento)
        .executeWithoutResult(
            estado -> {
              abrirInstantanea();
              assertThat(elPerfilPublicaContactos()).isFalse();
              enOtraTransaccion(PUBLICAR);
              assertThat(elPerfilPublicaContactos()).isTrue();
            });
  }

  /** Los cambios se confirman después de leer el perfil y antes de listar sus servicios. */
  @ParameterizedTest
  @EnumSource(names = {"READ_COMMITTED", "REPEATABLE_READ"})
  void elContenidoSaleDeUnSoloMomentoYLosContactosDelSiguiente(Isolation aislamiento) {
    ReputacionService espia = AopTestUtils.getUltimateTargetObject(reputaciones);
    doAnswer(
            lectura -> {
              enOtraTransaccion("UPDATE perfil_prestador SET disponibilidad = 'NO_DISPONIBLE'");
              enOtraTransaccion("UPDATE servicio_publicado SET nombre = 'Privado'");
              enOtraTransaccion(PROTEGER);
              return lectura.callRealMethod();
            })
        .when(espia)
        .reputacionDe(any(), any());

    PerfilPublicoDePrestador perfil =
        llamador(aislamiento)
            .execute(
                estado -> {
                  abrirInstantanea();
                  return descubrimiento.perfilPublico(idPrestador);
                });

    assertThat(perfil.admiteContratacion()).isTrue();
    assertThat(perfil.servicios())
        .extracting(ResumenPublicoDeServicio::nombre)
        .containsExactly("Público");
    assertThat(perfil.contactos() != null).as("publica contactos").isFalse();
  }

  /** Lo que quien llama todavía puede revertir no es público. Su transacción sigue intacta. */
  @ParameterizedTest
  @EnumSource(names = {"READ_COMMITTED", "REPEATABLE_READ"})
  void loQueNoEstaConfirmadoNoSePublica(Isolation aislamiento) {
    jdbc.update(PROTEGER);
    llamador(aislamiento)
        .executeWithoutResult(
            estado -> {
              jdbc.update(PUBLICAR);
              jdbc.update("UPDATE servicio_publicado SET nombre = 'Privado'");

              PerfilPublicoDePrestador perfil = descubrimiento.perfilPublico(idPrestador);

              assertThat(perfil.contactos() != null).as("publica contactos").isFalse();
              assertThat(perfil.servicios())
                  .extracting(ResumenPublicoDeServicio::nombre)
                  .containsExactly("Público");
              assertThat(jdbc.queryForList("SELECT nombre FROM servicio_publicado", String.class))
                  .containsExactly("Privado");
              estado.setRollbackOnly();
            });
    assertThat(elPerfilPublicaContactos()).isFalse();
  }

  // --- Apoyos ----------------------------------------------------------------

  private TransactionTemplate llamador(Isolation aislamiento) {
    TransactionTemplate plantilla = new TransactionTemplate(transacciones);
    plantilla.setIsolationLevel(aislamiento.value());
    return plantilla;
  }

  /** En REPEATABLE READ la instantánea empieza con la primera consulta, no al abrir. */
  private void abrirInstantanea() {
    assertThat(jdbc.queryForObject("SELECT count(*) FROM perfil_prestador", Long.class))
        .isPositive();
  }

  private void enOtraTransaccion(String cambio) {
    TransactionTemplate aparte = new TransactionTemplate(transacciones);
    aparte.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    aparte.executeWithoutResult(estado -> jdbc.update(cambio));
  }

  /** Falso también si el perfil ya no es público: no hay dónde mostrarlos. */
  private boolean elPerfilPublicaContactos() {
    try {
      return descubrimiento.perfilPublico(idPrestador).contactos() != null;
    } catch (ErrorDeAplicacion noExiste) {
      return false;
    }
  }
}
