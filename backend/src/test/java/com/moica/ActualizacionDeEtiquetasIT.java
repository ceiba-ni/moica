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

/** Aplica {@code V34} y {@code V92} sobre una base que ya tiene servicios publicados. */
class ActualizacionDeEtiquetasIT {

  @Test
  void v34YV92NoTocanLosServiciosNiLesInfierenEtiquetas(@TempDir Path previas, @TempDir Path nuevas)
      throws IOException {
    for (Resource migracion :
        new PathMatchingResourcePatternResolver().getResources("classpath:db/migration/V*.sql")) {
      String nombre = Objects.requireNonNull(migracion.getFilename());
      // V35 y V93 llegaron después y necesitan las tablas de V34.
      if (nombre.startsWith("V35__") || nombre.startsWith("V93__")) {
        continue;
      }
      boolean esDeEtiquetas = nombre.startsWith("V34__") || nombre.startsWith("V92__");
      try (var contenido = migracion.getInputStream()) {
        Files.copy(contenido, (esDeEtiquetas ? nuevas : previas).resolve(nombre));
      }
    }
    var postgres = PruebaDeIntegracionConPostgres.POSTGRES;
    new JdbcTemplate(
            new DriverManagerDataSource(
                postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword()))
        .execute("CREATE DATABASE actualizacion_de_etiquetas");
    var datos =
        new DriverManagerDataSource(
            postgres
                .getJdbcUrl()
                .replace("/" + postgres.getDatabaseName(), "/actualizacion_de_etiquetas"),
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
        INSERT INTO servicio_publicado (id_prestador, id_subcategoria_servicio,
            id_categoria_secundaria, nombre, descripcion, precio_referencia, estado)
        SELECT p.id_prestador, s.id_subcategoria_servicio,
            (SELECT min(id_categoria_servicio) FROM categoria_servicio c
             WHERE c.id_categoria_servicio <> s.id_categoria_servicio),
            'Bodas y ' || s.nombre, 'Anuncio previo con Lenovo', 499.99, 'ACTIVO'
        FROM perfil_prestador p, subcategoria_servicio s;
        INSERT INTO servicio_guardado (id_usuario, id_servicio_publicado)
        SELECT id_prestador, id_servicio_publicado FROM servicio_publicado
        """);
    var antes = instantanea(jdbc);

    var actualizacion =
        Flyway.configure()
            .dataSource(datos)
            .locations("filesystem:" + previas, "filesystem:" + nuevas)
            .outOfOrder(true)
            .load()
            .migrate();

    assertThat(actualizacion.migrationsExecuted).isEqualTo(2);
    assertThat(instantanea(jdbc)).isEqualTo(antes);
    assertThat(
            jdbc.queryForObject("SELECT count(*) FROM etiqueta_servicio_publicado", Integer.class))
        .isZero();
  }

  /** El índice de trigramas solo acelera: sin permiso para la extensión, las tablas se crean. */
  @Test
  void sinPermisoParaLaExtensionV34CreaLasTablasYNoElIndice() {
    var postgres = PruebaDeIntegracionConPostgres.POSTGRES;
    var administrador =
        new JdbcTemplate(
            new DriverManagerDataSource(
                postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword()));
    administrador.execute("CREATE ROLE migrador_limitado LOGIN PASSWORD 'ficticia'");
    administrador.execute("CREATE DATABASE etiquetas_sin_extension");
    String url =
        postgres.getJdbcUrl().replace("/" + postgres.getDatabaseName(), "/etiquetas_sin_extension");
    new JdbcTemplate(
            new DriverManagerDataSource(url, postgres.getUsername(), postgres.getPassword()))
        .execute("GRANT USAGE, CREATE ON SCHEMA public TO migrador_limitado");
    var datos = new DriverManagerDataSource(url, "migrador_limitado", "ficticia");

    var resultado =
        Flyway.configure()
            .dataSource(datos)
            .locations("classpath:db/migration")
            .target("34")
            .load()
            .migrate();

    assertThat(resultado.targetSchemaVersion).isEqualTo("34");
    assertThat(
            new JdbcTemplate(datos)
                .queryForList(
                    """
                    SELECT indexname FROM pg_indexes
                    WHERE tablename = 'etiqueta_servicio_publicado' ORDER BY 1
                    """,
                    String.class))
        .contains("ix_etiqueta_servicio_publicado_clave")
        .doesNotContain("ix_etiqueta_servicio_publicado_clave_trgm");
  }

  private static List<List<Map<String, Object>>> instantanea(JdbcTemplate jdbc) {
    return List.of(
        jdbc.queryForList("SELECT * FROM servicio_publicado ORDER BY 1"),
        jdbc.queryForList("SELECT * FROM servicio_guardado ORDER BY 1, 2"));
  }
}
