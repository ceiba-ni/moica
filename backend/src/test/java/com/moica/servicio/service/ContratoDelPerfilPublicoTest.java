package com.moica.servicio.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.moica.prestador.service.MedioContactoService;
import java.util.Objects;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.AnnotationTransactionAttributeSource;

/**
 * El contrato de transacciones del que depende la privacidad de los contactos (D-CON-01).
 *
 * <p>{@code FronteraDelPerfilPublicoIT} prueba sus efectos; esto avisa sin PostgreSQL si alguien lo
 * cambia.
 */
class ContratoDelPerfilPublicoTest {

  @Test
  void elPerfilNoParticipaEnLaTransaccionDeQuienLlama() throws Exception {
    assertThat(
            transaccionDe(DescubrimientoDeServiciosService.class, "perfilPublico")
                .getPropagationBehavior())
        .isEqualTo(TransactionDefinition.PROPAGATION_NOT_SUPPORTED);
  }

  @Test
  void elPermisoDeLosContactosSeDecideEnUnaTransaccionNuevaYActual() throws Exception {
    TransactionDefinition permiso = transaccionDe(MedioContactoService.class, "publicadosPor");

    assertThat(permiso.getPropagationBehavior())
        .isEqualTo(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    assertThat(permiso.getIsolationLevel())
        .isEqualTo(TransactionDefinition.ISOLATION_READ_COMMITTED);
  }

  private static TransactionDefinition transaccionDe(Class<?> servicio, String metodo)
      throws NoSuchMethodException {
    return Objects.requireNonNull(
        new AnnotationTransactionAttributeSource()
            .getTransactionAttribute(servicio.getMethod(metodo, Long.class), servicio));
  }
}
