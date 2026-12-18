package com.moica.demo;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.core.env.MapPropertySource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.testcontainers.containers.PostgreSQLContainer;

class CargaLocalDeDemoIT {
  @Test
  void migraUnaBaseVaciaYConservaIdsYUnaSolicitudPosterior() {
    try (var postgres = new PostgreSQLContainer<>("postgres:15-alpine")) {
      postgres.start();
      List<Long> servicios;
      Long solicitud;
      try (var primera = arrancar(postgres)) {
        var jdbc = primera.getBean(JdbcTemplate.class);
        servicios = idsDeServicios(jdbc);
        assertThat(servicios).hasSize(9);
        Long cliente =
            jdbc.queryForObject(
                """
                INSERT INTO usuario (nombre_completo, correo_electronico, clave_hash)
                VALUES ('Cliente de prueba', 'cliente@example.org', 'hash-de-fixture')
                RETURNING id_usuario
                """,
                Long.class);
        solicitud =
            jdbc.queryForObject(
                """
                INSERT INTO solicitud_servicio (id_cliente, id_servicio_publicado, id_municipio,
                    descripcion_necesidad, indicacion_ubicacion)
                VALUES (?, ?, (SELECT min(id_municipio) FROM municipio), 'Prueba', 'Prueba')
                RETURNING id_solicitud_servicio
                """,
                Long.class,
                cliente,
                servicios.getFirst());
      }
      try (var segunda = arrancar(postgres)) {
        var jdbc = segunda.getBean(JdbcTemplate.class);
        assertThat(idsDeServicios(jdbc)).isEqualTo(servicios);
        assertThat(
                jdbc.queryForObject(
                    """
                    SELECT estado_actual FROM solicitud_servicio s
                    JOIN usuario u ON u.id_usuario = s.id_cliente
                    WHERE s.id_solicitud_servicio = ? AND u.correo_electronico = 'cliente@example.org'
                    """,
                    String.class,
                    solicitud))
            .isEqualTo("PENDIENTE");
      }
    }
  }

  private static ConfigurableApplicationContext arrancar(PostgreSQLContainer<?> postgres) {
    return new SpringApplicationBuilder(CargaLocalDeDemo.class)
        .web(WebApplicationType.NONE)
        .initializers(
            contexto ->
                contexto
                    .getEnvironment()
                    .getPropertySources()
                    .addFirst(
                        new MapPropertySource(
                            "credencialesDePrueba",
                            Map.of(
                                "MOICA_DB_USUARIO", postgres.getUsername(),
                                "MOICA_DB_CLAVE", postgres.getPassword()))))
        .run(
            "--spring.datasource.url=" + postgres.getJdbcUrl(),
            "--spring.datasource.hikari.jdbc-url=" + postgres.getJdbcUrl(),
            "--moica.seed.demo.enabled=true");
  }

  private static List<Long> idsDeServicios(JdbcTemplate jdbc) {
    return jdbc.queryForList(
        "SELECT id_servicio_publicado FROM servicio_publicado ORDER BY id_servicio_publicado",
        Long.class);
  }
}
