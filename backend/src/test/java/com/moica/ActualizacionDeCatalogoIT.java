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

/**
 * Aplica {@code V33} fuera de orden y {@code V91} sobre una base desechable que ya tiene {@code
 * V90} y un anuncio en cada una de las nueve subcategorías anteriores, con sus referencias.
 */
class ActualizacionDeCatalogoIT {

  @Test
  void v33YV91ReclasificanSinCambiarIdentificadoresNiReferencias(@TempDir Path previas)
      throws IOException {
    for (Resource migracion :
        new PathMatchingResourcePatternResolver().getResources("classpath:db/migration/V*.sql")) {
      String nombre = Objects.requireNonNull(migracion.getFilename());
      if (!nombre.startsWith("V33__") && !nombre.startsWith("V91__")) {
        try (var contenido = migracion.getInputStream()) {
          Files.copy(contenido, previas.resolve(nombre));
        }
      }
    }
    var postgres = PruebaDeIntegracionConPostgres.POSTGRES;
    new JdbcTemplate(
            new DriverManagerDataSource(
                postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword()))
        .execute("CREATE DATABASE actualizacion_de_catalogo");
    var datos =
        new DriverManagerDataSource(
            postgres
                .getJdbcUrl()
                .replace("/" + postgres.getDatabaseName(), "/actualizacion_de_catalogo"),
            postgres.getUsername(),
            postgres.getPassword());
    Flyway.configure().dataSource(datos).locations("filesystem:" + previas).load().migrate();
    JdbcTemplate jdbc = new JdbcTemplate(datos);
    jdbc.execute(
        """
        INSERT INTO usuario (nombre_completo, correo_electronico, clave_hash)
        VALUES ('Cliente', 'previo.cliente@moica.test', 'x'),
               ('Prestador', 'previo.prestador@moica.test', 'x');
        INSERT INTO perfil_prestador (id_prestador, nombre_publico, descripcion, tipo_prestador,
            id_municipio_principal, descripcion_cobertura)
        SELECT id_usuario, 'Taller', 'Descripción', 'INDEPENDIENTE',
            (SELECT min(id_municipio) FROM municipio), 'Cobertura'
        FROM usuario WHERE nombre_completo = 'Prestador';
        INSERT INTO servicio_publicado (id_prestador, id_subcategoria_servicio, nombre, descripcion,
            precio_referencia, estado)
        SELECT p.id_prestador, s.id_subcategoria_servicio, s.nombre, 'Anuncio previo', 499.99,
            'ACTIVO'
        FROM perfil_prestador p, subcategoria_servicio s;
        INSERT INTO imagen_servicio_publicado (id_servicio_publicado, url_imagen)
        SELECT id_servicio_publicado, 'https://imagenes.moica.test/x.png' FROM servicio_publicado;
        INSERT INTO solicitud_servicio (id_cliente, id_servicio_publicado, id_municipio,
            descripcion_necesidad, indicacion_ubicacion, estado_actual)
        SELECT u.id_usuario, s.id_servicio_publicado, p.id_municipio_principal, 'Necesidad',
            'Lugar', 'PENDIENTE'
        FROM usuario u, servicio_publicado s, perfil_prestador p
        WHERE u.nombre_completo = 'Cliente';
        INSERT INTO servicio_guardado (id_usuario, id_servicio_publicado)
        SELECT id_usuario, id_servicio_publicado FROM usuario, servicio_publicado
        WHERE nombre_completo = 'Cliente'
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
            jdbc.queryForList(
                """
                SELECT s.nombre || ' > ' || c.nombre || ' > ' || sc.nombre
                FROM servicio_publicado s
                JOIN subcategoria_servicio sc USING (id_subcategoria_servicio)
                JOIN categoria_servicio c USING (id_categoria_servicio)
                WHERE s.id_categoria_secundaria IS NULL
                """,
                String.class))
        .containsExactlyInAnyOrder(
            "Plomería > Construcción y reparaciones > Fontanería",
            "Electricidad > Construcción y reparaciones > Electricidad",
            "Carpintería > Construcción y reparaciones > Carpintería",
            "Maquillaje > Belleza y cuidado personal > Maquillaje y estética",
            "Barbería/peluquería > Belleza y cuidado personal > Peluquería y barbería",
            "Uñas > Belleza y cuidado personal > Manicura y pedicura",
            "Reparación de computadoras > Tecnología > Reparación de equipos",
            "Diseño gráfico > Diseño y audiovisual > Diseño gráfico",
            "Soporte técnico > Tecnología > Redes y soporte técnico");
  }

  private static List<List<Map<String, Object>>> instantanea(JdbcTemplate jdbc) {
    return List.of(
        jdbc.queryForList(
            "SELECT id_servicio_publicado, id_prestador, id_subcategoria_servicio, nombre,"
                + " descripcion, precio_referencia, estado, fecha_creacion, fecha_actualizacion"
                + " FROM servicio_publicado ORDER BY 1"),
        jdbc.queryForList("SELECT * FROM imagen_servicio_publicado ORDER BY 1"),
        jdbc.queryForList("SELECT * FROM solicitud_servicio ORDER BY 1"),
        jdbc.queryForList("SELECT * FROM servicio_guardado ORDER BY 1, 2"));
  }
}
