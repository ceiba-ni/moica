package com.moica.demo;

import static org.assertj.core.api.Assertions.assertThat;

import com.moica.MoicaApplication;
import com.moica.NavegadorDePrueba;
import com.moica.PruebaDeIntegracionConPostgres;
import com.moica.demo.service.DemoService;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import org.junit.jupiter.api.Test;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.web.server.context.WebServerApplicationContext;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.core.env.MapPropertySource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import tools.jackson.databind.ObjectMapper;

class CargaLocalDeDemoIT {
  @Test
  void migraUnaBaseVaciaYConservaIdsYUnaSolicitudPosterior() {
    try (var postgres = new PostgreSQLContainer<>("postgres:15-alpine")) {
      postgres.start();
      List<Long> servicios;
      List<Long> calificaciones;
      Long solicitud;
      try (var primera = arrancar(postgres)) {
        CargaLocalDeDemo.cargarCatalogo(primera.getBean(DemoService.class));
        var jdbc = primera.getBean(JdbcTemplate.class);
        servicios = idsDeServicios(jdbc);
        assertThat(servicios).hasSize(9);
        calificaciones = idsDeCalificaciones(jdbc);
        assertThat(calificaciones).hasSize(4);
        assertThat(
                jdbc.queryForList(
                    """
                    SELECT count(*) FROM calificacion_usuario
                    JOIN solicitud_servicio USING (id_solicitud_servicio)
                    WHERE estado_actual = 'COMPLETADA' AND id_cliente = id_calificador
                    GROUP BY id_calificado ORDER BY count(*) DESC
                    """,
                    Integer.class))
            .containsExactly(3, 1);
        assertThat(
                jdbc.queryForObject("SELECT count(*) FROM cambio_estado_solicitud", Integer.class))
            .isEqualTo(12);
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
        CargaLocalDeDemo.cargarCatalogo(segunda.getBean(DemoService.class));
        var jdbc = segunda.getBean(JdbcTemplate.class);
        assertThat(idsDeServicios(jdbc)).isEqualTo(servicios);
        assertThat(idsDeCalificaciones(jdbc)).isEqualTo(calificaciones);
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
      comprobarApi(postgres);
    }
  }

  private static void comprobarApi(PostgreSQLContainer<?> postgres) {
    try (var api =
        aplicacion(MoicaApplication.class, postgres)
            .run(
                "--server.port=0",
                "--moica.seed.demo.enabled=false",
                "--moica.seguridad.secreto-jwt=" + PruebaDeIntegracionConPostgres.SECRETO_JWT,
                "--MOICA_TOTP_CLAVE_CIFRADO="
                    + PruebaDeIntegracionConPostgres.CLAVE_DE_CIFRADO_TOTP)) {
      var jdbc = api.getBean(JdbcTemplate.class);
      var mapeador = api.getBean(ObjectMapper.class);
      var servidor = Objects.requireNonNull(((WebServerApplicationContext) api).getWebServer());
      int puerto = servidor.getPort();
      var visitante = new NavegadorDePrueba(puerto, mapeador);
      for (var ejemplo : Map.of("julio", 3, "camila", 1, "lucia", 0).entrySet()) {
        Long id =
            jdbc.queryForObject(
                "SELECT id_usuario FROM usuario WHERE correo_electronico = ?",
                Long.class,
                "moica-demo-v1-" + ejemplo.getKey() + "@demo.moica.invalid");
        var respuesta = visitante.get("/api/prestadores/" + id);
        assertThat(respuesta.statusCode()).isEqualTo(200);
        var reputacion = mapeador.readTree(respuesta.body()).get("reputacionPrestador");
        assertThat(reputacion.get("cantidad").asInt()).isEqualTo(ejemplo.getValue());
        if (ejemplo.getValue() == 0) {
          assertThat(reputacion.get("promedio").isNull()).isTrue();
        }
      }
    }
  }

  private static ConfigurableApplicationContext arrancar(PostgreSQLContainer<?> postgres) {
    return aplicacion(CargaLocalDeDemo.class, postgres)
        .web(WebApplicationType.NONE)
        .run("--moica.seed.demo.enabled=true");
  }

  private static SpringApplicationBuilder aplicacion(
      Class<?> entrada, PostgreSQLContainer<?> postgres) {
    return new SpringApplicationBuilder(entrada)
        .initializers(
            contexto ->
                contexto
                    .getEnvironment()
                    .getPropertySources()
                    .addFirst(
                        new MapPropertySource(
                            "conexionDePrueba",
                            Map.of(
                                "spring.datasource.url", postgres.getJdbcUrl(),
                                "spring.datasource.hikari.jdbc-url", postgres.getJdbcUrl(),
                                "MOICA_DB_USUARIO", postgres.getUsername(),
                                "MOICA_DB_CLAVE", postgres.getPassword()))));
  }

  private static List<Long> idsDeServicios(JdbcTemplate jdbc) {
    return jdbc.queryForList(
        "SELECT id_servicio_publicado FROM servicio_publicado ORDER BY id_servicio_publicado",
        Long.class);
  }

  private static List<Long> idsDeCalificaciones(JdbcTemplate jdbc) {
    return jdbc.queryForList(
        "SELECT id_calificacion_usuario FROM calificacion_usuario ORDER BY id_calificacion_usuario",
        Long.class);
  }
}
