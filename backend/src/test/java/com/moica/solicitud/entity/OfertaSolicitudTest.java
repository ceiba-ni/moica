package com.moica.solicitud.entity;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.OffsetDateTime;
import org.junit.jupiter.api.Test;

/** De quién es cada revisión, que decide si alguien puede volver a pedir una conversación. */
class OfertaSolicitudTest {

  private static final long CLIENTE = 1L;
  private static final long PRESTADOR = 2L;

  private final OfertaSolicitud oferta = new OfertaSolicitud(10L);

  @Test
  void laPrimeraOfertaSoloCuentaParaLaOtraPersona() {
    ofertan(PRESTADOR);

    assertThat(oferta.ultimaRevisionDeLaContraparteDe(CLIENTE)).isOne();
    assertThat(oferta.ultimaRevisionDeLaContraparteDe(PRESTADOR)).isZero();
  }

  @Test
  void losCambiosPropiosSucesivosNoCuentanComoDeLaOtraPersona() {
    ofertan(PRESTADOR, PRESTADOR, PRESTADOR);

    assertThat(oferta.getRevision()).isEqualTo(3);
    assertThat(oferta.ultimaRevisionDeLaContraparteDe(PRESTADOR)).isZero();
    assertThat(oferta.ultimaRevisionDeLaContraparteDe(CLIENTE)).isEqualTo(3);
  }

  @Test
  void unCambioPropioNoTapaLaContraofertaAnterior() {
    ofertan(PRESTADOR, CLIENTE, PRESTADOR, PRESTADOR);

    assertThat(oferta.ultimaRevisionDeLaContraparteDe(PRESTADOR)).isEqualTo(2);
    assertThat(oferta.ultimaRevisionDeLaContraparteDe(CLIENTE)).isEqualTo(4);
  }

  private void ofertan(long... autores) {
    for (long autor : autores) {
      oferta.proponer(autor, null, OffsetDateTime.now());
    }
  }
}
