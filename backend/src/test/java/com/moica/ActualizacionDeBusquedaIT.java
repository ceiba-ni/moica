package com.moica;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

/** Aplica {@code V35} y {@code V93} sobre una base que ya tiene servicios publicados. */
class ActualizacionDeBusquedaIT {

  @Test
  void v35ConservaLosServiciosYLesDaLaFechaDeCreacion(@TempDir Path previas) throws IOException {
    for (Resource migracion :
        new PathMatchingResourcePatternResolver().getResources("classpath:db/migration/V*.sql")) {
      String nombre = Objects.requireNonNull(migracion.getFilename());
      if (!nombre.startsWith("V35__") && !nombre.startsWith("V93__")) {
        try (var contenido = migracion.getInputStream()) {
          Files.copy(contenido, previas.resolve(nombre));
        }
      }
    }
    var postgres = PruebaDeIntegracionConPostgres.POSTGRES;
    new JdbcTemplate(
            new DriverManagerDataSource(
                postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword()))
        .execute("CREATE DATABASE actualizacion_de_busqueda");
    var datos =
        new DriverManagerDataSource(
            postgres
                .getJdbcUrl()
                .replace("/" + postgres.getDatabaseName(), "/actualizacion_de_busqueda"),
            postgres.getUsername(),
            postgres.getPassword());
    Flyway.configure().dataSource(datos).locations("filesystem:" + previas).load().migrate();
    JdbcTemplate jdbc = new JdbcTemplate(datos);
    jdbc.execute(
        """
        INSERT INTO usuario (nombre_completo, correo_electronico, clave_hash)
        VALUES ('Prestador', 'previo@moica.test', 'x');
        INSERT INTO perfil_prestador (id_prestador, nombre_publico, descripcion, tipo_prestador,
            id_municipio_principal, descripcion_cobertura)
        SELECT id_usuario, 'Taller', 'Descripción', 'INDEPENDIENTE',
            (SELECT min(id_municipio) FROM municipio), 'Cobertura'
        FROM usuario;
        INSERT INTO servicio_publicado (id_prestador, id_subcategoria_servicio, nombre,
            descripcion, estado, fecha_creacion)
        SELECT p.id_prestador, (SELECT min(id_subcategoria_servicio) FROM subcategoria_servicio),
            e.estado, 'Atención en Diriamba, ¡señal incluida!', e.estado, '2026-01-02T03:04:05Z'
        FROM perfil_prestador p, (VALUES ('ACTIVO'), ('INACTIVO')) AS e (estado);
        INSERT INTO etiqueta_servicio_publicado (id_servicio_publicado, posicion, texto, clave)
        SELECT id_servicio_publicado, 1, 'Uñas Acrílicas', 'uñas acrilicas'
        FROM servicio_publicado
        """);
    var antes = instantanea(jdbc);

    var actualizacion =
        Flyway.configure()
            .dataSource(datos)
            .locations("classpath:db/migration")
            .outOfOrder(true)
            .load()
            .migrate();

    assertThat(actualizacion.migrationsExecuted).isEqualTo(2);
    assertThat(instantanea(jdbc)).isEqualTo(antes);
    assertThat(
            jdbc.queryForObject(
                "SELECT bool_and(fecha_publicacion = fecha_creacion) FROM servicio_publicado",
                Boolean.class))
        .isTrue();
    assertThat(
            jdbc.queryForList(
                "SELECT DISTINCT palabras_descripcion FROM servicio_publicado", String.class))
        .containsExactly(" atencion en diriamba señal incluida ");
    assertThat(
            jdbc.queryForList(
                "SELECT DISTINCT palabras FROM etiqueta_servicio_publicado", String.class))
        .containsExactly(" uñas acrilicas ");

    // Activar uno que estaba inactivo no lo hace pasar por nuevo: no se sabe si ya se publicó.
    jdbc.update("UPDATE servicio_publicado SET estado = 'ACTIVO'");
    assertThat(
            jdbc.queryForObject(
                "SELECT count(DISTINCT fecha_publicacion) FROM servicio_publicado", Integer.class))
        .isEqualTo(1);
  }

  private static List<List<Map<String, Object>>> instantanea(JdbcTemplate jdbc) {
    return List.of(
        jdbc.queryForList(
            """
            SELECT id_servicio_publicado, id_prestador, id_subcategoria_servicio, nombre,
                descripcion, estado, fecha_creacion, fecha_actualizacion
            FROM servicio_publicado ORDER BY 1
            """),
        jdbc.queryForList(
            "SELECT id_servicio_publicado, posicion, texto, clave FROM etiqueta_servicio_publicado"
                + " ORDER BY 1"));
  }
}
