package com.moica.servicio.service;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.dao.InvalidDataAccessApiUsageException;
import org.springframework.dao.QueryTimeoutException;
import org.springframework.transaction.TransactionTimedOutException;

/**
 * Cuándo un fallo es que se agotó el tiempo. Que PostgreSQL corte la búsqueda y suelte la conexión
 * lo comprueba {@code BusquedaPorRelevanciaIT}.
 */
class PlazoDeBusquedaTest {

  @Test
  void reconoceElPlazoAgotadoSoloOEnvueltoYNoOtrosFallos() {
    TransactionTimedOutException vencido = new TransactionTimedOutException("vencida");

    assertThat(agotado(new QueryTimeoutException("cancelada"))).isTrue();
    assertThat(agotado(vencido)).isTrue();
    // Spring Data lo envuelve si vence justo antes de una consulta derivada del nombre del método.
    assertThat(agotado(new InvalidDataAccessApiUsageException("consulta", vencido))).isTrue();
    assertThat(agotado(new DataAccessResourceFailureException("sin conexión"))).isFalse();
    assertThat(agotado(new IllegalStateException())).isFalse();
  }

  private static boolean agotado(RuntimeException fallo) {
    return DescubrimientoDeServiciosService.seAgotoElTiempo(fallo);
  }
}
